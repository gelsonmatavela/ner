/**
 * Cliente da API principal, usado so pelo simulador USSD.
 *
 * O simulador nao toca na base de dados da plataforma: tudo o que e dinheiro
 * passa pelos mesmos endpoints que o site usa, por isso a divisao e a razao
 * sao feitas pelas regras do backend, sem copia nenhuma.
 *
 * Duas sessoes, porque o backend separa os papeis:
 *   - tesouraria: confirma pagamentos (o papel do operador da carteira),
 *     cria os itens dos trabalhos e le as encomendas para o painel;
 *   - "Cliente USSD": compra artigos, musica e bilhetes, que o backend nao
 *     aceita anonimos. Dizimos e ofertas vao sem sessao, como no site.
 */

const API_URL = process.env.SIMULADOR_API_URL ?? 'http://localhost:3333';
const IGREJA = process.env.SIMULADOR_CHURCH_SLUG ?? 'ner';

// Contas de teste do seed do backend (apps/backend/prisma/seed.ts).
const TESOURARIA = {
  email: process.env.SIMULADOR_TESOURARIA_EMAIL ?? 'tesouraria@ner.co.mz',
  password: process.env.SIMULADOR_TESOURARIA_SENHA ?? 'ner-desenvolvimento-2026',
};
// Criada pelo proprio simulador na primeira compra.
const CLIENTE_USSD = {
  name: 'Cliente USSD *0001#',
  email: process.env.SIMULADOR_CLIENTE_EMAIL ?? 'ussd@simulador.ner',
  password: process.env.SIMULADOR_CLIENTE_SENHA ?? 'simulador-ussd-0001',
};

export type Rede = 'MPESA' | 'EMOLA' | 'MKESH';
export type Source =
  | 'DONATION'
  | 'PRODUCT'
  | 'DIGITAL'
  | 'EVENT_TICKET'
  | 'COURSE'
  | 'SERVICE'
  | 'SPACE';

export interface CatalogItem {
  id: string;
  source: Source;
  slug: string;
  name: string;
  priceCents: number;
  active: boolean;
  stock: number | null;
  splitRules: { beneficiaryId: string; beneficiaryName: string; basisPoints: number }[];
}

export interface Beneficiary {
  id: string;
  kind: 'CHURCH' | 'ARTIST' | 'MINISTRY' | 'PARTNER' | 'PLATFORM';
  name: string;
  payoutPhone: string | null;
  isChurchDefault: boolean;
}

export interface Order {
  id: string;
  reference: string;
  source: Source;
  status: string;
  totalCents: number;
  buyerName: string | null;
  buyerPhone: string | null;
  createdAt: string;
  confirmedAt: string | null;
  items: {
    description: string;
    splits: { beneficiaryName: string; basisPoints: number; amountCents: number }[];
  }[];
  payment: { method: string; status: string; providerRef: string | null } | null;
}

export type OrderLine =
  | { catalogItemId: string; quantity?: number }
  | { donation: { purpose: 'TITHE' | 'OFFERING'; amountCents: number } };

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`${API_URL}/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const json = (await response.json().catch(() => null)) as
    | (T & { error?: { message?: string } })
    | null;
  if (!response.ok) {
    throw new ApiError(json?.error?.message ?? `A API respondeu ${response.status}.`, response.status);
  }
  return json as T;
}

// ------------------------------------------------------------------- sessoes

interface Sessao {
  token: string;
  expira: number;
}

const globalSessoes = globalThis as unknown as { __simuladorSessoes?: Map<string, Sessao> };
const sessoes = (globalSessoes.__simuladorSessoes ??= new Map<string, Sessao>());

async function abrirSessao(email: string, password: string): Promise<Sessao> {
  const s = await call<{ accessToken: string; expiresInSeconds: number }>('POST', '/auth/login', {
    email,
    password,
  });
  // Renova um minuto antes de o token expirar.
  return { token: s.accessToken, expira: Date.now() + (s.expiresInSeconds - 60) * 1000 };
}

async function token(quem: 'tesouraria' | 'cliente', renovar = false): Promise<string> {
  const actual = sessoes.get(quem);
  if (actual && !renovar && actual.expira > Date.now()) return actual.token;

  let sessao: Sessao;
  if (quem === 'tesouraria') {
    sessao = await abrirSessao(TESOURARIA.email, TESOURARIA.password);
  } else {
    try {
      sessao = await abrirSessao(CLIENTE_USSD.email, CLIENTE_USSD.password);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      await call('POST', '/auth/register', { ...CLIENTE_USSD, churchSlug: IGREJA });
      sessao = await abrirSessao(CLIENTE_USSD.email, CLIENTE_USSD.password);
    }
  }
  sessoes.set(quem, sessao);
  return sessao.token;
}

/** Chamada autenticada; se o token caducou entretanto, renova e repete uma vez. */
async function como<T>(
  quem: 'tesouraria' | 'cliente',
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  try {
    return await call<T>(method, path, body, await token(quem));
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    return call<T>(method, path, body, await token(quem, true));
  }
}

// -------------------------------------------------------------------- pedidos

let igrejaId: string | null = null;

/**
 * Caminho da igreja pelo id. As rotas aceitam o slug, mas o requireRole do
 * backend compara a membership com o que vem no URL -- com o slug, a
 * tesouraria recebe "Nao pertence a esta igreja".
 */
async function igreja(): Promise<string> {
  igrejaId ??= (await call<{ id: string }>('GET', `/churches/slug/${IGREJA}`)).id;
  return `/churches/${igrejaId}`;
}

export async function listCatalog(source?: Source): Promise<CatalogItem[]> {
  const query = source ? `&source=${source}` : '';
  const { data } = await call<{ data: CatalogItem[] }>('GET', `${await igreja()}/catalog?pageSize=100${query}`);
  return data;
}

export async function createCatalogItem(input: {
  source: Source;
  slug: string;
  name: string;
  priceCents: number;
  stock?: number;
  splits?: { beneficiaryId: string; basisPoints: number }[];
}): Promise<CatalogItem> {
  return como<CatalogItem>('tesouraria', 'POST', `${await igreja()}/catalog`, input);
}

export async function listBeneficiaries(): Promise<Beneficiary[]> {
  return como<Beneficiary[]>('tesouraria', 'GET', `${await igreja()}/beneficiaries`);
}

export async function createBeneficiary(input: {
  kind: Beneficiary['kind'];
  name: string;
  payoutPhone?: string;
}): Promise<Beneficiary> {
  return como<Beneficiary>('tesouraria', 'POST', `${await igreja()}/beneficiaries`, input);
}

export async function createOrder(input: {
  lines: OrderLine[];
  method?: Rede;
  buyerName?: string;
  buyerPhone?: string;
  note?: string;
}): Promise<Order> {
  const soDoacoes = input.lines.every((line) => 'donation' in line);
  return soDoacoes
    ? call<Order>('POST', `${await igreja()}/orders`, input)
    : como<Order>('cliente', 'POST', `${await igreja()}/orders`, input);
}

/** O que a carteira faria ao debitar: confirmar o pagamento na tesouraria. */
export async function confirmOrder(orderId: string, providerRef: string): Promise<Order> {
  return como<Order>('tesouraria', 'POST', `${await igreja()}/orders/${orderId}/confirm`, { providerRef });
}

export async function listOrders(pageSize = 20): Promise<Order[]> {
  const { data } = await como<{ data: Order[] }>(
    'tesouraria',
    'GET',
    `${await igreja()}/orders?pageSize=${pageSize}`,
  );
  return data;
}
