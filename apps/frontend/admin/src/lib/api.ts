import 'server-only';

/**
 * Cliente da API, do lado do servidor.
 *
 * `server-only` no topo nao e decoracao: garante que este ficheiro nunca entra
 * num bundle do browser. Os tokens vivem em cookies httpOnly e sao lidos aqui;
 * se este modulo fosse importado por engano num componente de cliente, a
 * compilacao falha em vez de o token de um tesoureiro acabar no JavaScript
 * servido ao browser.
 *
 * Todo o painel le por aqui. Nao ha um unico `fetch` directo a API noutro
 * ficheiro -- e o que garante que a renovacao da sessao e o formato de erro
 * sao tratados uma vez so.
 */
import { cookies } from 'next/headers';
import { ACCESS_COOKIE, REFRESH_COOKIE } from './session-cookies';

const BASE_URL = process.env.API_URL ?? 'http://localhost:3333';

/** Forma do erro que o backend devolve sempre. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Envia o token de acesso. Por defeito envia, se existir. */
  auth?: boolean;
}

async function readCookie(name: string): Promise<string | null> {
  const store = await cookies();
  return store.get(name)?.value ?? null;
}

async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    // Nada no painel pode vir de cache: um saldo ou um stock com um minuto de
    // atraso leva alguem a liquidar dinheiro que ja nao esta la.
    cache: 'no-store',
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Resposta nao-JSON: o backend esta em baixo ou ha um proxy pelo meio.
  }

  if (!response.ok) {
    const body = data as ApiErrorBody | null;
    throw new ApiError(
      body?.error?.message ?? `A API respondeu ${response.status}.`,
      response.status,
      body?.error?.code ?? 'INTERNAL_ERROR',
      body?.error?.details,
    );
  }

  return data as T;
}

/**
 * Chama a API, renovando a sessao uma vez se o token de acesso tiver expirado.
 *
 * O token dura 15 minutos e um painel de gestao fica aberto num separador a
 * manha toda. Sem esta renovacao, voltar ao separador depois do almoco atirava
 * para o ecra de entrada a meio de um trabalho.
 *
 * A renovacao so GRAVA os cookies novos quando ha um `cookies()` gravavel --
 * ou seja, numa Server Action ou Route Handler. Durante a renderizacao de uma
 * pagina o Next nao deixa escrever cookies; nesse caso usa-se o token novo
 * neste pedido e deixa-se a gravacao para a proxima accao.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false;
  const token = useAuth ? await readCookie(ACCESS_COOKIE) : null;

  try {
    return await send<T>(path, options, token);
  } catch (error) {
    const expirou = error instanceof ApiError && error.isUnauthenticated;
    if (!useAuth || !expirou) throw error;

    const refreshToken = await readCookie(REFRESH_COOKIE);
    if (!refreshToken) throw error;

    const renovada = await send<{ accessToken: string; refreshToken: string }>(
      '/v1/auth/refresh',
      { method: 'POST', body: { refreshToken } },
      null,
    ).catch(() => null);

    // A renovacao tambem falhou: a sessao acabou mesmo.
    if (!renovada) throw error;

    await tryPersistTokens(renovada.accessToken, renovada.refreshToken);
    return send<T>(path, options, renovada.accessToken);
  }
}

/** Numa renderizacao os cookies sao so de leitura -- nao e erro, e o Next. */
async function tryPersistTokens(accessToken: string, refreshToken: string): Promise<void> {
  try {
    const { writeSessionCookies } = await import('./session-cookies');
    await writeSessionCookies({ accessToken, refreshToken });
  } catch {
    // Ignorado de proposito: o pedido em curso segue com o token novo.
  }
}

/** Chamada publica: nunca envia token, mesmo que haja sessao aberta. */
export function publicApi<T>(path: string, options: Omit<RequestOptions, 'auth'> = {}) {
  return api<T>(path, { ...options, auth: false });
}

/**
 * Mensagem pronta a mostrar a partir de um erro qualquer.
 *
 * Existe para as Server Actions nao repetirem o mesmo `instanceof` cinco
 * vezes. O que NAO esta aqui e deliberado: nao se inventa uma mensagem
 * simpatica por cima da do backend. A API escreve em portugues e sabe o
 * porque -- "saldo insuficiente" e util, "ocorreu um erro" nao e.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return fallback;
}

/**
 * Traduz os erros de validacao do backend para o campo a que pertencem.
 *
 * O Zod responde `details: [{ path: 'body.priceCents', message: ... }]`; os
 * formularios so conhecem `priceCents`.
 */
export function fieldErrors(error: unknown): Record<string, string> | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const details = error.details;

  if (Array.isArray(details)) {
    const fields: Record<string, string> = {};
    for (const issue of details as { path?: string; message?: string }[]) {
      const path = issue.path?.replace(/^body\./, '');
      if (path && issue.message) fields[path] = issue.message;
    }
    return Object.keys(fields).length > 0 ? fields : undefined;
  }

  if (details && typeof details === 'object' && 'field' in details) {
    const field = (details as { field?: string }).field;
    if (field) return { [field]: error.message };
  }

  return undefined;
}
