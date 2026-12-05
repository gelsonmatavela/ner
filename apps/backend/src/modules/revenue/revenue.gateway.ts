/**
 * Ponte entre as encomendas e o NetShop.
 *
 * Tres regras que este ficheiro existe para garantir, para alem das do
 * `revenue.service.ts`:
 *
 *  1. O ESTADO DA GATEWAY MANDA. Nunca acreditamos na resposta sincrona nem
 *     no webhook como ultima palavra: ambos passam pela mesma funcao de
 *     liquidacao, que trata o estado como dado e nao como pedido.
 *  2. O VALOR CONFIRMADO TEM DE BATER CERTO. Se a gateway confirmar um valor
 *     diferente do que pedimos, NAO creditamos nada -- fica para reconciliacao
 *     humana. Creditar o valor errado em silencio e pior do que nao creditar.
 *  3. QUEM APANHA A TRANSICAO E QUE LIQUIDA. O webhook e o polling do browser
 *     chegam quase sempre ao mesmo tempo; a actualizacao e condicionada ao
 *     estado anterior, por isso so uma delas credita a razao.
 */
import { normalizePhone } from '@igreja/shared';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError, badRequest, conflict, isAppError, notFound } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import {
  createCharge,
  createPayout as createGatewayPayout,
  fromGatewayAmount,
  getCharge,
  getPayout as getGatewayPayout,
  netshopConfigured,
  ping,
  idempotencyKey,
  toNetShopMethod,
  toNetShopPayoutMethod,
  verifyWebhookSignature,
  type NetShopCharge,
  type NetShopPayout,
} from '../../lib/netshop.js';
import { env } from '../../config/env.js';
import type { OrderWithDetail, PayoutWithBeneficiary } from './revenue.repository.js';
import { revenueRepository } from './revenue.repository.js';
import { buildReference, creditLedger } from './revenue.service.js';
import type {
  CheckoutDto,
  CreatePayoutInput,
  GatewayHealthDto,
  ListPayoutsQuery,
  PaymentStateDto,
  PayoutDto,
  StartCheckoutInput,
} from './revenue.schemas.js';
import { buildPaginationMeta, toSkipTake } from '@igreja/shared';
import type { Paginated } from '@igreja/shared';

const PROVIDER = 'netshop';

type PaymentRow = Prisma.PaymentGetPayload<object>;

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function assertConfigured(): void {
  if (!netshopConfigured()) {
    throw new AppError(
      'INTERNAL_ERROR',
      'A gateway de pagamentos ainda nao esta configurada. Use a confirmacao manual.',
    );
  }
}

// ------------------------------------------------------------------ liquidacao

type SettleOutcome =
  | { kind: 'paid'; settledNow: boolean }
  | { kind: 'pending' }
  | { kind: 'failed'; reason: string }
  | { kind: 'mismatch'; expectedCents: number; confirmedCents: number };

/**
 * Transforma o estado de uma cobranca do NetShop em movimento na base de dados.
 *
 * Correr isto duas vezes com a mesma cobranca e seguro e esperado: a segunda
 * nao credita nada. E o unico caminho pelo qual um pagamento da gateway e
 * liquidado -- resposta sincrona, polling e webhook entram todos por aqui.
 */
async function settleCharge(payment: PaymentRow, charge: NetShopCharge): Promise<SettleOutcome> {
  const churchId = payment.churchId;
  const payload = charge as unknown as Prisma.InputJsonValue;

  if (charge.status === 'pending') {
    await revenueRepository.updatePayment(payment.id, {
      provider: PROVIDER,
      providerChargeId: charge.id,
      providerPayload: payload,
    });
    return { kind: 'pending' };
  }

  if (charge.status === 'failed') {
    const reason =
      charge.failed_reason ??
      charge.provider?.responseDesc ??
      'O pagamento nao foi concluido na gateway.';

    // Condicionado a PENDING: se ja tiver sido pago entretanto (webhook de
    // "failed" atrasado a chegar depois do "paid"), nao se desfaz nada.
    await revenueRepository.transaction(async (tx) => {
      await tx.payment.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: {
          status: 'FAILED',
          provider: PROVIDER,
          providerChargeId: charge.id,
          providerPayload: payload,
          failureReason: reason,
        },
      });
    });

    return { kind: 'failed', reason };
  }

  // --- paid -----------------------------------------------------------------

  const confirmedCents = fromGatewayAmount(charge.amount);
  if (confirmedCents !== payment.amountCents) {
    // Nao creditar nada. Na pratica isto so acontece se a unidade do campo
    // `amount` da gateway nao for a que assumimos (ver NETSHOP_AMOUNT_UNIT) --
    // e nesse caso creditar seria errar em todas as transaccoes de uma vez.
    logger.error(
      {
        paymentId: payment.id,
        chargeId: charge.id,
        expectedCents: payment.amountCents,
        confirmedCents,
        amountUnit: env.NETSHOP_AMOUNT_UNIT,
      },
      'NetShop confirmou um valor diferente do pedido -- liquidacao suspensa',
    );

    await revenueRepository.updatePayment(payment.id, {
      provider: PROVIDER,
      providerChargeId: charge.id,
      providerPayload: payload,
      failureReason: `Valor confirmado (${confirmedCents}) difere do pedido (${payment.amountCents}).`,
    });

    return { kind: 'mismatch', expectedCents: payment.amountCents, confirmedCents };
  }

  const settledNow = await revenueRepository.transaction(async (tx) => {
    const paidAt = charge.processed_at ? new Date(charge.processed_at) : new Date();

    // A referencia do provedor e o codigo da transaccao quando existe (e o que
    // o contribuinte ve no SMS do M-Pesa); o id da cobranca serve de recurso.
    const providerRef = charge.provider?.transactionID ?? charge.id;

    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ['PENDING', 'FAILED'] } },
      data: {
        status: 'PAID',
        provider: PROVIDER,
        providerChargeId: charge.id,
        providerRef,
        providerPayload: payload,
        paidAt,
        failureReason: null,
      },
    });

    // Outra chamada apanhou a transicao primeiro. Nada a fazer: ela ja creditou.
    if (claimed.count === 0) return false;

    const order = await revenueRepository.findOrderById(churchId, payment.orderId, tx);
    if (!order) return false;

    await tx.order.update({
      where: { id: order.id },
      data: { status: 'CONFIRMED', confirmedAt: paidAt },
    });

    // Stock so baixa quando o dinheiro entra, nunca na reserva.
    for (const item of order.items) {
      if (!item.catalogItemId) continue;
      await tx.catalogItem.updateMany({
        where: { id: item.catalogItemId, churchId, stock: { not: null } },
        data: { stock: { decrement: item.quantity } },
      });
    }

    await creditLedger(tx, churchId, order as OrderWithDetail);
    return true;
  });

  return { kind: 'paid', settledNow };
}

/** Frase para quem esta a pagar, a partir do resultado da liquidacao. */
function messageFor(outcome: SettleOutcome, method: string): string {
  switch (outcome.kind) {
    case 'paid':
      return 'Pagamento confirmado. Obrigado!';
    case 'failed':
      return outcome.reason;
    case 'mismatch':
      return 'O pagamento foi recebido mas o valor nao confere. A tesouraria vai verificar.';
    case 'pending':
      return method === 'CARD'
        ? 'Vai ser encaminhado para a pagina segura de pagamento.'
        : 'Confirme o pagamento no telemovel, introduzindo o PIN.';
  }
}

// -------------------------------------------------------------------- checkout

export async function startCheckout(
  churchId: string,
  orderId: string,
  input: StartCheckoutInput,
): Promise<CheckoutDto> {
  assertConfigured();

  const order = await revenueRepository.findOrderById(churchId, orderId);
  if (!order) throw notFound('Encomenda', 'Encomenda nao encontrada.');

  if (order.totalCents === 0 || !order.payment) {
    throw badRequest('Esta encomenda e gratuita: nao ha nada a pagar.');
  }
  if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
    throw conflict('Esta encomenda ja foi cancelada ou reembolsada.');
  }
  if (order.payment.status === 'PAID') {
    throw conflict('Esta encomenda ja foi paga.');
  }

  const method = toNetShopMethod(input.method);
  if (!method) {
    throw badRequest(`O metodo ${input.method} nao passa pela gateway.`);
  }

  let msisdn: string | null = null;
  if (method !== 'card') {
    const raw = input.payerPhone ?? order.buyerPhone ?? '';
    msisdn = normalizePhone(raw);
    if (!msisdn) {
      throw badRequest(
        'Numero de telemovel invalido. Use um numero mocambicano, por exemplo 84 123 4567.',
        { payerPhone: input.payerPhone ?? order.buyerPhone },
      );
    }
  }

  // Cada tentativa tem a sua chave: repetir o mesmo clique reaproveita a
  // cobranca; tentar de novo depois de falhar cria uma cobranca nova.
  const attempt = order.payment.attemptCount + 1;

  await revenueRepository.updatePayment(order.payment.id, {
    method: input.method,
    status: 'PENDING',
    provider: PROVIDER,
    attemptCount: attempt,
    failureReason: null,
    ...(msisdn ? { payerPhone: msisdn } : {}),
  });

  const charge = await createCharge({
    amountCents: order.payment.amountCents,
    method,
    msisdn,
    customerEmail: input.customerEmail ?? null,
    // O id do Payment e global: e por ele que o webhook nos encontra, mesmo
    // que a resposta deste POST se perca.
    reference: order.payment.id,
    returnUrl: input.returnUrl ?? null,
    metadata: {
      churchId,
      orderId: order.id,
      orderReference: order.reference,
      source: order.source,
    },
    idempotencyKey: idempotencyKey(order.payment.id, attempt),
  });

  const checkoutUrl = charge.checkout?.hosted_url ?? null;
  if (checkoutUrl) {
    await revenueRepository.updatePayment(order.payment.id, { checkoutUrl });
  }

  const outcome = await settleCharge(
    { ...order.payment, attemptCount: attempt } as PaymentRow,
    charge,
  );

  return {
    paymentId: order.payment.id,
    orderId: order.id,
    orderReference: order.reference,
    status: charge.status,
    method: input.method,
    amountCents: order.payment.amountCents,
    checkoutUrl,
    settled: outcome.kind === 'paid',
    message: messageFor(outcome, input.method),
    failureReason: outcome.kind === 'failed' ? outcome.reason : null,
  };
}

/**
 * Reconcilia o pagamento contra a gateway.
 *
 * E este o endpoint que o browser consulta de 5 em 5 segundos enquanto o
 * cliente marca o PIN. Consulta pela referencia (o id do Payment), por isso
 * funciona mesmo que nunca tenhamos chegado a guardar o id da cobranca.
 */
export async function refreshPaymentStatus(
  churchId: string,
  orderId: string,
): Promise<PaymentStateDto> {
  const payment = await revenueRepository.findPaymentByOrderId(churchId, orderId);
  if (!payment) throw notFound('Pagamento', 'Esta encomenda nao tem pagamento associado.');

  // Estado terminal: nao vale a pena ir a gateway outra vez.
  if (payment.status === 'PAID' || payment.status === 'REFUNDED') {
    return toPaymentState(payment, 'Pagamento confirmado.');
  }

  if (!payment.provider || !netshopConfigured()) {
    return toPaymentState(payment, 'Este pagamento nao passa pela gateway.');
  }

  const charge = await getCharge(payment.providerChargeId ?? payment.id);
  const outcome = await settleCharge(payment, charge);

  const updated = await revenueRepository.findPaymentByOrderId(churchId, orderId);
  return toPaymentState(updated ?? payment, messageFor(outcome, payment.method));
}

/**
 * Estado da encomenda deduzido do pagamento.
 *
 * E uma deducao e nao uma leitura porque e o pagamento que conduz a encomenda:
 * `settleCharge` move os dois juntos, na mesma transaccao. Um pagamento
 * falhado deixa a encomenda PENDENTE de proposito -- o cliente ainda pode
 * tentar outro metodo.
 */
const ORDER_STATUS_BY_PAYMENT = {
  PAID: 'CONFIRMED',
  REFUNDED: 'REFUNDED',
  CANCELLED: 'CANCELLED',
  PENDING: 'PENDING',
  FAILED: 'PENDING',
} as const;

function toPaymentState(payment: PaymentRow, message: string): PaymentStateDto {
  return {
    paymentId: payment.id,
    orderId: payment.orderId,
    orderStatus: ORDER_STATUS_BY_PAYMENT[payment.status],
    status: payment.status,
    amountCents: payment.amountCents,
    providerRef: payment.providerRef,
    paidAt: toIso(payment.paidAt),
    failureReason: payment.failureReason,
    message,
  };
}

// -------------------------------------------------------------------- webhooks

interface WebhookEnvelope {
  event?: string;
  type?: string;
  event_type?: string;
  data?: unknown;
  charge?: unknown;
  payout?: unknown;
}

/**
 * Processa um evento do NetShop.
 *
 * Devolve sempre sem erro quando o evento nao nos diz respeito. O erro de
 * assinatura e a UNICA razao para recusar: tudo o resto que falhe e melhor
 * reconciliado pelo polling do que repetido durante 72 horas.
 */
export async function handleWebhook(
  rawBody: Buffer,
  signature: string | undefined,
): Promise<{ handled: boolean; event: string | null }> {
  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new AppError('UNAUTHENTICATED', 'Assinatura do webhook invalida.');
  }

  let envelope: WebhookEnvelope;
  try {
    envelope = JSON.parse(rawBody.toString('utf8')) as WebhookEnvelope;
  } catch {
    throw badRequest('Corpo do webhook nao e JSON valido.');
  }

  const event = envelope.event ?? envelope.type ?? envelope.event_type ?? null;

  if (event === 'charge.paid' || event === 'charge.failed' || event === 'charge.pending') {
    const charge = (envelope.data ?? envelope.charge ?? envelope) as NetShopCharge;
    const payment = await revenueRepository.findPaymentForWebhook({
      ...(charge.reference ? { paymentId: charge.reference } : {}),
      ...(charge.id ? { chargeId: charge.id } : {}),
    });

    if (!payment) {
      logger.warn({ event, chargeId: charge.id }, 'Webhook do NetShop sem pagamento conhecido');
      return { handled: false, event };
    }

    const outcome = await settleCharge(payment, charge);
    logger.info({ event, paymentId: payment.id, outcome: outcome.kind }, 'Webhook processado');
    return { handled: true, event };
  }

  if (event === 'payout.completed' || event === 'payout.failed') {
    const remote = (envelope.data ?? envelope.payout ?? envelope) as NetShopPayout;
    const payout = await revenueRepository.findPayoutForWebhook({
      ...(remote.reference ? { payoutId: remote.reference } : {}),
      ...(remote.id ? { providerPayoutId: remote.id } : {}),
    });

    if (!payout) {
      logger.warn({ event, payoutId: remote.id }, 'Webhook de payout sem registo conhecido');
      return { handled: false, event };
    }

    await settlePayout(payout, remote);
    return { handled: true, event };
  }

  // refund.created, dispute.opened, subscription.renewed: ainda nao tratados.
  logger.debug({ event }, 'Evento do NetShop ignorado');
  return { handled: false, event };
}

// --------------------------------------------------------------------- payouts

function toPayoutDto(payout: PayoutWithBeneficiary): PayoutDto {
  return {
    id: payout.id,
    reference: payout.reference,
    beneficiaryId: payout.beneficiaryId,
    beneficiaryName: payout.beneficiary.name,
    status: payout.status,
    amountCents: payout.amountCents,
    method: payout.method,
    destination: payout.destination,
    note: payout.note,
    paidAt: toIso(payout.paidAt),
    failureReason: payout.failureReason,
    createdAt: payout.createdAt.toISOString(),
  };
}

/**
 * Debita a razao quando a liquidacao se confirma.
 *
 * O `payoutId` da razao e UNICO, por isso um callback repetido nao debita
 * duas vezes -- a garantia esta no esquema, nao na memoria desta funcao.
 */
async function settlePayout(
  payout: { id: string; churchId: string; beneficiaryId: string; amountCents: number; reference: string; status: string },
  remote: NetShopPayout,
): Promise<'PAID' | 'FAILED' | 'PENDING'> {
  const payload = remote as unknown as Prisma.InputJsonValue;

  if (remote.status === 'pending') {
    await revenueRepository.transaction(async (tx) => {
      await tx.payout.updateMany({
        where: { id: payout.id, status: 'PENDING' },
        data: { provider: PROVIDER, providerPayoutId: remote.id, providerPayload: payload },
      });
    });
    return 'PENDING';
  }

  if (remote.status === 'failed') {
    const reason =
      remote.failed_reason ?? remote.provider?.responseDesc ?? 'A gateway recusou a liquidacao.';

    await revenueRepository.transaction(async (tx) => {
      await tx.payout.updateMany({
        where: { id: payout.id, status: 'PENDING' },
        data: {
          status: 'FAILED',
          provider: PROVIDER,
          providerPayoutId: remote.id,
          providerPayload: payload,
          failureReason: reason,
        },
      });
    });
    return 'FAILED';
  }

  await revenueRepository.transaction(async (tx) => {
    const claimed = await tx.payout.updateMany({
      where: { id: payout.id, status: 'PENDING' },
      data: {
        status: 'PAID',
        provider: PROVIDER,
        providerPayoutId: remote.id,
        providerPayload: payload,
        paidAt: remote.processed_at ? new Date(remote.processed_at) : new Date(),
        failureReason: null,
      },
    });

    if (claimed.count === 0) return;

    await tx.ledgerEntry.createMany({
      data: [
        {
          churchId: payout.churchId,
          beneficiaryId: payout.beneficiaryId,
          direction: 'DEBIT',
          amountCents: payout.amountCents,
          description: `Liquidacao ${payout.reference}`,
          payoutId: payout.id,
        },
      ],
      skipDuplicates: true,
    });
  });

  return 'PAID';
}

export async function requestPayout(
  churchId: string,
  input: CreatePayoutInput,
): Promise<PayoutDto> {
  assertConfigured();

  const beneficiary = await revenueRepository.findBeneficiaryById(churchId, input.beneficiaryId);
  if (!beneficiary) throw notFound('Beneficiario', 'Beneficiario nao encontrado.');
  if (!beneficiary.active) throw conflict('Este beneficiario esta inactivo.');

  const destination = normalizePhone(input.destination ?? beneficiary.payoutPhone ?? '');
  if (!destination) {
    throw badRequest(
      'Falta o numero para onde liquidar. Registe o telefone do beneficiario ou indique um.',
    );
  }

  const method = toNetShopPayoutMethod(input.method);
  if (!method) {
    throw badRequest('As liquidacoes automaticas so existem em M-Pesa e e-Mola.');
  }

  // O saldo e sempre somado da razao -- nao ha campo "saldo" para ficar
  // desactualizado. Liquidar mais do que entrou seria criar dinheiro.
  const { creditedCents, paidOutCents } = await revenueRepository.sumLedger(
    churchId,
    beneficiary.id,
  );
  const balanceCents = creditedCents - paidOutCents;
  const amountCents = input.amountCents ?? balanceCents;

  if (amountCents <= 0) {
    throw badRequest('Nao ha saldo a liquidar para este beneficiario.', { balanceCents });
  }
  if (amountCents > balanceCents) {
    throw badRequest('O valor pedido e maior do que o saldo disponivel.', {
      balanceCents,
      requestedCents: amountCents,
    });
  }

  // O registo nasce PENDENTE antes de a gateway ser chamada: se a chamada
  // falhar a meio, fica rasto do que se tentou fazer.
  const created = await revenueRepository.transaction((tx) =>
    tx.payout.create({
      data: {
        church: { connect: { id: churchId } },
        beneficiary: { connect: { id: beneficiary.id } },
        amountCents,
        method: input.method,
        reference: buildReference('PAY'),
        destination,
        provider: PROVIDER,
        attemptCount: 1,
        ...(input.note ? { note: input.note } : {}),
      },
      include: { beneficiary: { select: { id: true, name: true } } },
    }),
  );

  let remote: NetShopPayout;
  try {
    remote = await createGatewayPayout({
      amountCents,
      method,
      msisdn: destination,
      reference: created.id,
      metadata: { churchId, beneficiaryId: beneficiary.id, reference: created.reference },
      idempotencyKey: idempotencyKey(created.id, 1),
    });
  } catch (error) {
    // A distincao aqui vale dinheiro. Um erro 4xx (numero invalido, saldo
    // insuficiente na carteira NetShop) e uma RECUSA: nada saiu, e seguro
    // marcar como falhado. Um timeout ou um 5xx deixa o resultado DESCONHECIDO
    // -- o dinheiro pode ter saido. Nesse caso a liquidacao fica PENDENTE e e
    // reconciliada por `GET /payouts/:id`. Marcar falhado aqui convidaria
    // alguem a repetir o pagamento e a pagar duas vezes ao mesmo beneficiario.
    const definitiva = isAppError(error) && error.expected && error.code !== 'RATE_LIMITED';
    const reason = isAppError(error) ? error.message : 'Falha ao contactar a gateway.';

    await revenueRepository.transaction(async (tx) => {
      await tx.payout.updateMany({
        where: { id: created.id, status: 'PENDING' },
        data: definitiva ? { status: 'FAILED', failureReason: reason } : { failureReason: reason },
      });
    });

    if (!definitiva) {
      logger.error(
        { payoutId: created.id, churchId, amountCents },
        'Resultado da liquidacao desconhecido -- fica pendente para reconciliacao',
      );
    }

    throw error;
  }

  // Fora do try: uma falha a escrever na base de dados nao pode marcar como
  // falhada uma liquidacao que a gateway ja confirmou.
  await settlePayout(created, remote);

  const refreshed = await revenueRepository.findPayoutById(churchId, created.id);
  return toPayoutDto((refreshed ?? created) as PayoutWithBeneficiary);
}

/** Reconcilia uma liquidacao presa em pendente contra a gateway. */
export async function refreshPayoutStatus(
  churchId: string,
  payoutId: string,
): Promise<PayoutDto> {
  const payout = await revenueRepository.findPayoutById(churchId, payoutId);
  if (!payout) throw notFound('Liquidacao', 'Liquidacao nao encontrada.');

  if (payout.status === 'PENDING' && payout.provider === PROVIDER) {
    try {
      const remote = await getGatewayPayout(payout.providerPayoutId ?? payout.id);
      await settlePayout(payout, remote);
    } catch (error) {
      // A gateway nao conhece esta referencia: a chamada nunca chegou la.
      // Nada saiu, logo pode ser fechada como falhada em seguranca.
      if (isAppError(error) && error.code === 'NOT_FOUND') {
        await revenueRepository.transaction(async (tx) => {
          await tx.payout.updateMany({
            where: { id: payout.id, status: 'PENDING' },
            data: {
              status: 'FAILED',
              failureReason: 'A gateway nao tem registo desta liquidacao.',
            },
          });
        });
      } else {
        throw error;
      }
    }
  }

  const refreshed = await revenueRepository.findPayoutById(churchId, payoutId);
  return toPayoutDto((refreshed ?? payout) as PayoutWithBeneficiary);
}

export async function listPayouts(
  churchId: string,
  query: ListPayoutsQuery,
): Promise<Paginated<PayoutDto>> {
  const where: Prisma.PayoutWhereInput = { churchId };
  if (query.beneficiaryId) where.beneficiaryId = query.beneficiaryId;
  if (query.status) where.status = query.status;

  const { skip, take } = toSkipTake(query);
  const { data, total } = await revenueRepository.findPayouts({ where, skip, take });

  return { data: data.map(toPayoutDto), meta: buildPaginationMeta(query, total) };
}

// ---------------------------------------------------------------------- saude

/**
 * Valida a ligacao a gateway. `canonicalHost: false` significa que a
 * NETSHOP_BASE_URL deste backend esta errada -- vale a pena correr isto antes
 * de abrir os pagamentos ao publico.
 */
export async function gatewayHealth(): Promise<GatewayHealthDto> {
  if (!netshopConfigured()) {
    return {
      configured: false,
      reachable: false,
      canonicalHost: null,
      baseUrl: env.NETSHOP_BASE_URL,
      message: 'NETSHOP_API_KEY e NETSHOP_WALLET_ID nao estao definidos.',
    };
  }

  try {
    const result = await ping();
    return {
      configured: true,
      reachable: Boolean(result.ok),
      canonicalHost: Boolean(result.canonical_host),
      baseUrl: env.NETSHOP_BASE_URL,
      message: result.canonical_host
        ? 'Ligacao ao NetShop confirmada.'
        : 'A gateway responde, mas a Base URL configurada nao e a canonica.',
    };
  } catch (error) {
    return {
      configured: true,
      reachable: false,
      canonicalHost: null,
      baseUrl: env.NETSHOP_BASE_URL,
      message: error instanceof AppError ? error.message : 'Sem resposta do NetShop.',
    };
  }
}
