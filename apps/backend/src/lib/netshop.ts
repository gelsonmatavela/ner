/**
 * NetShop -- gateway de pagamentos mocambicana.
 *
 * Cobre M-Pesa, e-Mola, mKesh e Visa/Mastercard numa so API. As carteiras
 * moveis confirmam no telemovel do cliente; o cartao devolve um
 * `checkout.hosted_url` para onde se redirecciona o comprador.
 *
 * AVISO: a API e 100% LIVE. Nao ha sandbox nem subdominio de testes. Toda a
 * chamada feita com as chaves `ns_live_` move dinheiro real, inclusive a
 * partir da maquina de desenvolvimento.
 *
 * Este ficheiro so fala com a gateway. Nao toca na base de dados, nao decide
 * nada sobre encomendas -- isso e do `revenue.gateway.ts`.
 */
import { createHash, createHmac, timingSafeEqual as nodeTimingSafeEqual } from 'node:crypto';
import type { Cents } from '@igreja/shared';
import { env } from '../config/env.js';
import { AppError, badRequest, providerError } from './errors.js';

// ------------------------------------------------------------------ dominio

/** Metodos aceites pela gateway (campo `method` do POST /charges). */
export const NETSHOP_METHODS = ['mpesa', 'emola', 'mkesh', 'card'] as const;
export type NetShopMethod = (typeof NETSHOP_METHODS)[number];

/** Estados de uma cobranca. So `paid` e `failed` sao terminais. */
export type NetShopStatus = 'paid' | 'pending' | 'failed';

/** Estados de um payout. `completed` e o equivalente a `paid`. */
export type NetShopPayoutStatus = 'completed' | 'pending' | 'failed';

/**
 * Minimos por metodo, em METICAIS inteiros (tabela 11 da documentacao).
 *
 * Validados aqui e nao so na gateway: uma doacao de 5 MT rejeitada pelo
 * NetShop chega ao utilizador como erro 422 cru; validada aqui, chega como
 * uma frase que diz o que fazer.
 */
export const MIN_AMOUNT_MT: Record<NetShopMethod, number> = {
  mpesa: 10,
  emola: 10,
  mkesh: 10,
  card: 1,
};

export const NETSHOP_METHOD_LABELS: Record<NetShopMethod, string> = {
  mpesa: 'M-Pesa',
  emola: 'e-Mola',
  mkesh: 'mKesh',
  card: 'Visa / Mastercard',
};

/** Metodos do nosso enum que a gateway sabe processar. */
const METHOD_TO_NETSHOP = {
  MPESA: 'mpesa',
  EMOLA: 'emola',
  MKESH: 'mkesh',
  CARD: 'card',
} as const satisfies Record<string, NetShopMethod>;

export type GatewayPaymentMethod = keyof typeof METHOD_TO_NETSHOP;

/**
 * BANK_TRANSFER e CASH nao passam pela gateway: sao confirmados a mao pelo
 * tesoureiro, pelo endpoint de confirmacao manual.
 */
export function toNetShopMethod(method: string): NetShopMethod | null {
  return METHOD_TO_NETSHOP[method as GatewayPaymentMethod] ?? null;
}

/** Payouts B2C so existem em M-Pesa e e-Mola (seccao 7 da documentacao). */
export const PAYOUT_METHODS = ['mpesa', 'emola'] as const;
export type NetShopPayoutMethod = (typeof PAYOUT_METHODS)[number];

export function toNetShopPayoutMethod(method: string): NetShopPayoutMethod | null {
  const mapped = toNetShopMethod(method);
  return mapped === 'mpesa' || mapped === 'emola' ? mapped : null;
}

// -------------------------------------------------------------------- valores

/**
 * Converte o nosso inteiro em centavos para o `amount` da gateway.
 *
 * Guardamos centavos; o NetShop espera (quase de certeza) meticais inteiros.
 * Em vez de arredondar em silencio -- o que faria o cliente pagar um valor
 * diferente do que viu no ecra -- recusamos o troco. Na pratica nao e um
 * limite: todos os precos do catalogo sao fixados em meticais redondos.
 */
export function toGatewayAmount(cents: Cents): number {
  if (!Number.isInteger(cents) || cents < 0) {
    throw badRequest(`Valor invalido para cobranca: ${cents}.`);
  }

  if (env.NETSHOP_AMOUNT_UNIT === 'cent') return cents;

  if (cents % 100 !== 0) {
    throw badRequest(
      'O NetShop cobra em meticais inteiros. Ajuste o valor para nao ter centavos.',
      { amountCents: cents },
    );
  }
  return cents / 100;
}

/** Caminho inverso, para comparar o que a gateway confirmou com o que pedimos. */
export function fromGatewayAmount(amount: number): Cents {
  return env.NETSHOP_AMOUNT_UNIT === 'cent' ? Math.round(amount) : Math.round(amount * 100);
}

// ----------------------------------------------------------------- transporte

export function netshopConfigured(): boolean {
  return Boolean(env.NETSHOP_API_KEY && env.NETSHOP_WALLET_ID);
}

function authHeaders(idempotencyKey?: string): Record<string, string> {
  if (!env.NETSHOP_API_KEY || !env.NETSHOP_WALLET_ID) {
    throw new AppError(
      'INTERNAL_ERROR',
      'A gateway de pagamentos nao esta configurada nesta instalacao.',
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${env.NETSHOP_API_KEY}`,
    'X-Wallet-ID': env.NETSHOP_WALLET_ID,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  return headers;
}

interface NetShopErrorBody {
  error?: string;
  code?: string;
  message?: string;
}

/**
 * Erros da gateway que sao do PEDIDO (valor abaixo do minimo, numero invalido)
 * e nao da ligacao. Devolvem 4xx ao cliente com a mensagem do NetShop, em vez
 * de um 502 que faria parecer que a gateway esta em baixo.
 */
const CLIENT_FAULT_CODES = new Set([
  'validation_error',
  'amount_below_minimum',
  'amount_above_maximum',
  'method_disabled',
  'charge_not_refundable',
  'refund_exceeds_charge',
  'refund_exceeds_remaining',
  'insufficient_balance',
  'automatic_refunds_disabled',
]);

function translateError(status: number, body: NetShopErrorBody | null): AppError {
  const code = body?.code ?? body?.error;
  const message = body?.message ?? body?.error ?? `O NetShop devolveu ${status}.`;

  if (code === 'charge_not_found' || code === 'payout_not_found' || code === 'refund_not_found') {
    return new AppError('NOT_FOUND', 'Transaccao nao encontrada na gateway.', { details: { code } });
  }
  if (status === 409) {
    return new AppError('CONFLICT', message, { details: { code } });
  }
  if (status === 429) {
    return new AppError('RATE_LIMITED', 'A gateway recusou por excesso de pedidos.');
  }
  if (code && CLIENT_FAULT_CODES.has(code)) {
    return badRequest(message, { code });
  }
  if (status === 401 || status === 403) {
    // Credenciais erradas sao problema NOSSO, nao de quem esta a pagar.
    return new AppError('INTERNAL_ERROR', 'Credenciais do NetShop recusadas.', {
      details: { code },
    });
  }

  return providerError(message);
}

async function request<T>(
  path: string,
  init: { method: 'GET' | 'POST' | 'PATCH'; body?: unknown; idempotencyKey?: string },
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.NETSHOP_TIMEOUT_MS);

  try {
    const response = await fetch(`${env.NETSHOP_BASE_URL}${path}`, {
      method: init.method,
      headers: authHeaders(init.idempotencyKey),
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      signal: controller.signal,
    });

    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Resposta nao-JSON (pagina de erro do proxy, por exemplo).
    }

    if (!response.ok) {
      throw translateError(response.status, data as NetShopErrorBody | null);
    }

    return data as T;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      // O cliente pode ter sido debitado: nunca tratar como falha definitiva.
      throw providerError('O NetShop nao respondeu a tempo. Consulte o estado antes de repetir.');
    }
    throw providerError(
      `Falha na ligacao ao NetShop: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- idempotencia

/**
 * Chave deterministica por (pagamento, tentativa), formatada como UUID.
 *
 * Duplo clique ou retry de rede na MESMA tentativa reutiliza a cobranca
 * original em vez de criar uma segunda. Uma nova tentativa -- depois de a
 * primeira falhar -- incrementa o contador e gera chave nova, como deve ser:
 * sem isso, quem errasse o PIN ficava preso a resposta falhada para sempre.
 */
export function idempotencyKey(scope: string, attempt: number): string {
  const hash = createHash('sha256').update(`${scope}:${attempt}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32),
  ].join('-');
}

// -------------------------------------------------------------------- cobrancas

export interface NetShopCharge {
  id: string;
  status: NetShopStatus;
  amount: number;
  currency: string;
  method?: string;
  reference?: string;
  msisdn?: string;
  fee?: number;
  fees?: { platform?: number; our?: number; provider?: number };
  net?: number;
  checkout?: { type?: string; hosted_url?: string; order_id?: string };
  provider?: {
    transactionID?: string;
    thirdPartyReference?: string;
    responseCode?: string;
    responseDesc?: string;
  };
  card?: {
    masked_pan?: string;
    brand?: string;
    last4?: string;
    issuer?: string;
    issuer_country?: string;
  };
  failed_reason?: string | null;
  created_at?: string;
  processed_at?: string;
}

export interface CreateChargeParams {
  amountCents: Cents;
  method: NetShopMethod;
  /** Obrigatorio nas carteiras moveis (+258...), omitido no cartao. */
  msisdn?: string | null;
  customerEmail?: string | null;
  /** O que nos identifica a transaccao. Usamos o id do Payment. */
  reference: string;
  returnUrl?: string | null;
  metadata?: Record<string, unknown>;
  idempotencyKey: string;
}

export async function createCharge(params: CreateChargeParams): Promise<NetShopCharge> {
  const amount = toGatewayAmount(params.amountCents);
  const minimum = MIN_AMOUNT_MT[params.method];
  const amountMT = params.amountCents / 100;

  if (amountMT < minimum) {
    throw badRequest(
      `O valor minimo em ${NETSHOP_METHOD_LABELS[params.method]} e ${minimum} MT.`,
      { minimumMT: minimum, amountCents: params.amountCents },
    );
  }

  if (params.method !== 'card' && !params.msisdn) {
    throw badRequest('As carteiras moveis precisam do numero de telemovel de quem paga.');
  }

  const body: Record<string, unknown> = {
    amount,
    currency: 'MZN',
    method: params.method,
    reference: params.reference,
    metadata: params.metadata ?? {},
  };
  if (params.method !== 'card') body['msisdn'] = params.msisdn;
  if (params.customerEmail) body['customer_email'] = params.customerEmail;

  const returnUrl = params.returnUrl ?? env.NETSHOP_RETURN_URL;
  if (returnUrl) body['return_url'] = returnUrl;

  return request<NetShopCharge>('/charges', {
    method: 'POST',
    body,
    idempotencyKey: params.idempotencyKey,
  });
}

/**
 * Fonte de verdade do estado de uma cobranca.
 *
 * Aceita o id devolvido pelo NetShop ou o `reference` que enviamos -- logo
 * funciona mesmo que a resposta do POST se tenha perdido pelo caminho.
 */
export function getCharge(idOrReference: string): Promise<NetShopCharge> {
  return request<NetShopCharge>(`/charges/${encodeURIComponent(idOrReference)}`, { method: 'GET' });
}

// --------------------------------------------------------------------- payouts

export interface NetShopPayout {
  id: string;
  status: NetShopPayoutStatus;
  amount: number;
  currency: string;
  method?: string;
  reference?: string;
  msisdn?: string;
  fees?: { our?: number; provider?: number };
  net?: number;
  provider?: {
    transactionID?: string;
    thirdPartyReference?: string;
    responseCode?: string;
    responseDesc?: string;
  };
  failed_reason?: string | null;
  created_at?: string;
  processed_at?: string;
}

export interface CreatePayoutParams {
  amountCents: Cents;
  method: NetShopPayoutMethod;
  /** MSISDN de quem recebe, em +258... */
  msisdn: string;
  reference: string;
  metadata?: Record<string, unknown>;
  idempotencyKey: string;
}

export function createPayout(params: CreatePayoutParams): Promise<NetShopPayout> {
  return request<NetShopPayout>('/payouts', {
    method: 'POST',
    body: {
      amount: toGatewayAmount(params.amountCents),
      currency: 'MZN',
      method: params.method,
      msisdn: params.msisdn,
      reference: params.reference,
      metadata: params.metadata ?? {},
    },
    idempotencyKey: params.idempotencyKey,
  });
}

export function getPayout(idOrReference: string): Promise<NetShopPayout> {
  return request<NetShopPayout>(`/payouts/${encodeURIComponent(idOrReference)}`, { method: 'GET' });
}

// ------------------------------------------------------------------ reembolsos

export interface NetShopRefund {
  id: string;
  status: 'pending' | 'completed' | 'failed' | 'rejected';
  charge_id: string;
  amount: number;
  currency: string;
  method?: string;
  is_partial?: boolean;
  net?: number;
  reason?: string;
  failed_reason?: string | null;
  reference?: string;
  created_at?: string;
}

export const REFUND_REASONS = [
  'duplicate',
  'fraudulent',
  'requested_by_customer',
  'product_not_received',
  'other',
] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

export function createRefund(params: {
  chargeId: string;
  /** Omitido reembolsa o total. */
  amountCents?: Cents;
  reason: RefundReason;
  note?: string;
  idempotencyKey: string;
}): Promise<NetShopRefund> {
  return request<NetShopRefund>('/refunds', {
    method: 'POST',
    body: {
      charge_id: params.chargeId,
      ...(params.amountCents === undefined
        ? {}
        : { amount: toGatewayAmount(params.amountCents) }),
      reason: params.reason,
      ...(params.note ? { note: params.note } : {}),
    },
    idempotencyKey: params.idempotencyKey,
  });
}

// ------------------------------------------------------------------- health

/**
 * Valida a Base URL antes de ir a producao. `canonical_host: false` significa
 * que o backend esta a apontar para o dominio errado.
 */
export function ping(): Promise<{ ok: boolean; canonical_host: boolean }> {
  return request<{ ok: boolean; canonical_host: boolean }>('/ping', { method: 'GET' });
}

// ------------------------------------------------------------------ webhooks

/** Eventos que nos dizem respeito. Os restantes sao aceites e ignorados. */
export const HANDLED_WEBHOOK_EVENTS = [
  'charge.paid',
  'charge.failed',
  'charge.pending',
  'payout.completed',
  'payout.failed',
  'refund.created',
] as const;

/**
 * Valida o header `X-NetShop-Signature` (HMAC-SHA256 sobre o corpo cru).
 *
 * Recebe o Buffer original e nunca o objecto ja parseado: `JSON.stringify` de
 * um corpo reserializado nao reproduz os bytes assinados -- ordem das chaves,
 * espacos, escapes -- e a assinatura falharia sempre. O caminho de menor
 * resistencia nesse cenario e desligar a validacao, e ai o endpoint fica
 * aberto a qualquer um que saiba o URL.
 */
export function verifyWebhookSignature(rawBody: Buffer, signatureHeader?: string): boolean {
  const secret = env.NETSHOP_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;

  // Tolera o prefixo "sha256=" usado por varias gateways.
  const received = signatureHeader.trim().replace(/^sha256=/i, '');
  const hex = createHmac('sha256', secret).update(rawBody).digest('hex');
  const base64 = createHmac('sha256', secret).update(rawBody).digest('base64');

  return constantTimeEquals(received, hex) || constantTimeEquals(received, base64);
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return nodeTimingSafeEqual(bufferA, bufferB);
}
