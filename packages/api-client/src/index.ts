/**
 * Cliente tipado da API, partilhado por Admin, Platform e Mobile.
 *
 * Os tipos sao gerados a partir do OpenAPI do backend:
 *   pnpm gen:api     (exporta openapi.json e regenera src/generated/schema.d.ts)
 *
 * Regra do projecto: nenhuma app faz fetch a mao nem redeclara tipos da API.
 */
import createClient, { type Middleware } from 'openapi-fetch';
import {
  apiErrorMessage,
  isApiErrorBody,
  type ApiErrorBody,
  type ApiErrorCode,
} from '@igreja/shared';
import type { paths } from './generated/schema.js';

export type { paths };
export * from './types.js';

/** Erro lancado pelos helpers que preferem excepcao a `{ data, error }`. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, body: ApiErrorBody) {
    super(apiErrorMessage(body));
    this.name = 'ApiError';
    this.status = status;
    this.code = body.error.code;
    this.details = body.error.details;
    this.requestId = body.error.requestId;
  }
}

export interface ApiClientOptions {
  /** Ex.: https://api.igrejasustentavel.co.mz */
  baseUrl: string;
  /** Token de acesso actual (SecureStore no mobile, cookie/sessao na web). */
  getAccessToken?: () => string | null | undefined | Promise<string | null | undefined>;
  /** Igreja activa -- enviada em X-Church-Id nas rotas multi-tenant. */
  getChurchId?: () => string | null | undefined | Promise<string | null | undefined>;
  /** Chamado em qualquer 401: tentar refresh e devolver true para repetir. */
  onUnauthorized?: () => void | Promise<void>;
  /** Cabecalhos fixos adicionais. */
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
}

export function createApiClient(options: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    headers: options.headers,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });

  const authMiddleware: Middleware = {
    async onRequest({ request }) {
      const token = await options.getAccessToken?.();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);

      const churchId = await options.getChurchId?.();
      if (churchId) request.headers.set('X-Church-Id', churchId);

      return request;
    },
    async onResponse({ response }) {
      if (response.status === 401) await options.onUnauthorized?.();
      return response;
    },
  };

  client.use(authMiddleware);

  return client;
}

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * Converte a resposta `{ data, error }` do openapi-fetch em valor ou excepcao.
 * Util dentro do TanStack Query, que espera que a falha seja lancada.
 */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined) {
    if (isApiErrorBody(result.error)) {
      throw new ApiError(result.response.status, result.error);
    }
    throw new ApiError(result.response.status, {
      error: { code: 'INTERNAL_ERROR', message: 'Resposta de erro inesperada da API.' },
    });
  }
  return result.data as T;
}
