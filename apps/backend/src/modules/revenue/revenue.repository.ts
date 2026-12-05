/**
 * Acesso a dados das receitas. Unico ficheiro do modulo que conhece o Prisma.
 *
 * Todas as consultas filtram por churchId: nenhuma igreja ve o dinheiro de
 * outra, nem por engano.
 */
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

export type Tx = Prisma.TransactionClient;

/** Inclui tudo o que o DTO da encomenda precisa, numa so ida a base de dados. */
export const orderInclude = {
  items: {
    include: {
      splits: { include: { beneficiary: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: 'asc' },
  },
  payment: true,
} satisfies Prisma.OrderInclude;

export type OrderWithDetail = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export type CatalogItemWithRules = Prisma.CatalogItemGetPayload<{
  include: { splitRules: { include: { beneficiary: { select: { id: true; name: true } } } } };
}>;

export type PayoutWithBeneficiary = Prisma.PayoutGetPayload<{
  include: { beneficiary: { select: { id: true; name: true } } };
}>;

export const revenueRepository = {
  // ------------------------------------------------------------ beneficiarios

  findBeneficiaries(churchId: string) {
    return prisma.beneficiary.findMany({
      where: { churchId, deletedAt: null },
      orderBy: [{ isChurchDefault: 'desc' }, { name: 'asc' }],
    });
  },

  findBeneficiaryById(churchId: string, beneficiaryId: string) {
    return prisma.beneficiary.findFirst({
      where: { id: beneficiaryId, churchId, deletedAt: null },
    });
  },

  findChurchBeneficiary(churchId: string, tx: Tx = prisma) {
    return tx.beneficiary.findFirst({
      where: { churchId, isChurchDefault: true, deletedAt: null },
    });
  },

  createBeneficiary(data: Prisma.BeneficiaryCreateInput, tx: Tx = prisma) {
    return tx.beneficiary.create({ data });
  },

  // ---------------------------------------------------------------- catalogo

  findCatalogItems(params: { where: Prisma.CatalogItemWhereInput; skip: number; take: number }) {
    const where = { ...params.where, deletedAt: null };
    return Promise.all([
      prisma.catalogItem.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: [{ source: 'asc' }, { name: 'asc' }],
        include: {
          splitRules: { include: { beneficiary: { select: { id: true, name: true } } } },
        },
      }),
      prisma.catalogItem.count({ where }),
    ]).then(([data, total]) => ({ data, total }));
  },

  findCatalogItemById(churchId: string, id: string, tx: Tx = prisma) {
    return tx.catalogItem.findFirst({
      where: { id, churchId, deletedAt: null },
      include: { splitRules: { include: { beneficiary: { select: { id: true, name: true } } } } },
    });
  },

  findCatalogItemBySlug(churchId: string, slug: string, tx: Tx = prisma) {
    return tx.catalogItem.findFirst({
      where: { slug, churchId, deletedAt: null },
      include: { splitRules: { include: { beneficiary: { select: { id: true, name: true } } } } },
    });
  },

  /**
   * Quantos lugares/unidades ja foram levados de cada artigo.
   *
   * Conta encomendas CONFIRMED e tambem as PENDING: uma inscricao que esta a
   * ser paga neste momento ocupa um lugar. Nao contar as pendentes faria duas
   * pessoas pagarem o ultimo bilhete ao mesmo tempo.
   *
   * O stock fisico e diferente: esse e descontado da coluna `stock` so quando
   * o dinheiro entra. Aqui conta-se a LOTACAO, que e sobre espaco e nao sobre
   * existencias.
   */
  async countTakenByCatalogItem(churchId: string, catalogItemIds: string[], tx: Tx = prisma) {
    if (catalogItemIds.length === 0) return new Map<string, number>();

    const rows = await tx.orderItem.groupBy({
      by: ['catalogItemId'],
      where: {
        catalogItemId: { in: catalogItemIds },
        order: { churchId, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] } },
      },
      _sum: { quantity: true },
    });

    return new Map(
      rows
        .filter((row): row is typeof row & { catalogItemId: string } => row.catalogItemId !== null)
        .map((row) => [row.catalogItemId, row._sum.quantity ?? 0]),
    );
  },

  createCatalogItem(data: Prisma.CatalogItemCreateInput) {
    return prisma.catalogItem.create({
      data,
      include: { splitRules: { include: { beneficiary: { select: { id: true, name: true } } } } },
    });
  },

  // -------------------------------------------------------------- encomendas

  findOrderById(churchId: string, orderId: string, tx: Tx = prisma) {
    return tx.order.findFirst({
      where: { id: orderId, churchId, deletedAt: null },
      include: orderInclude,
    });
  },

  findOrders(params: { where: Prisma.OrderWhereInput; skip: number; take: number }) {
    const where = { ...params.where, deletedAt: null };
    return Promise.all([
      prisma.order.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: orderInclude,
      }),
      prisma.order.count({ where }),
    ]).then(([data, total]) => ({ data, total }));
  },

  /** Encomendas de uma pessoa, em todas as igrejas. Nunca inclui anonimas. */
  findOrdersByBuyer(params: { buyerUserId: string; skip: number; take: number }) {
    const where: Prisma.OrderWhereInput = { buyerUserId: params.buyerUserId, deletedAt: null };
    return Promise.all([
      prisma.order.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: orderInclude,
      }),
      prisma.order.count({ where }),
    ]).then(([data, total]) => ({ data, total }));
  },

  findPaymentByProviderRef(churchId: string, providerRef: string, tx: Tx = prisma) {
    return tx.payment.findFirst({ where: { churchId, providerRef } });
  },

  // -------------------------------------------------------------- pagamentos

  findPaymentByOrderId(churchId: string, orderId: string, tx: Tx = prisma) {
    return tx.payment.findFirst({ where: { churchId, orderId } });
  },

  /**
   * Procura global, SEM churchId -- e o unico sitio em todo o modulo onde isso
   * acontece, e tem motivo: o webhook do NetShop chega sem saber de que igreja
   * e a transaccao. A igreja e deduzida do pagamento encontrado, e e com ela
   * que todo o resto do processamento continua a filtrar.
   */
  findPaymentForWebhook(params: { paymentId?: string; chargeId?: string }, tx: Tx = prisma) {
    const or: Prisma.PaymentWhereInput[] = [];
    if (params.paymentId) or.push({ id: params.paymentId });
    if (params.chargeId) or.push({ providerChargeId: params.chargeId });
    if (or.length === 0) return Promise.resolve(null);

    return tx.payment.findFirst({ where: { OR: or } });
  },

  updatePayment(paymentId: string, data: Prisma.PaymentUpdateInput, tx: Tx = prisma) {
    return tx.payment.update({ where: { id: paymentId }, data });
  },

  // ------------------------------------------------------------------ payouts

  findPayoutByReference(churchId: string, reference: string, tx: Tx = prisma) {
    return tx.payout.findFirst({ where: { churchId, reference } });
  },

  findPayoutById(churchId: string, payoutId: string, tx: Tx = prisma) {
    return tx.payout.findFirst({
      where: { id: payoutId, churchId },
      include: { beneficiary: { select: { id: true, name: true } } },
    });
  },

  /** Como no webhook das cobrancas: o callback do payout vem sem igreja. */
  findPayoutForWebhook(params: { payoutId?: string; providerPayoutId?: string }, tx: Tx = prisma) {
    const or: Prisma.PayoutWhereInput[] = [];
    if (params.payoutId) or.push({ id: params.payoutId });
    if (params.providerPayoutId) or.push({ providerPayoutId: params.providerPayoutId });
    if (or.length === 0) return Promise.resolve(null);

    return tx.payout.findFirst({ where: { OR: or } });
  },

  findPayouts(params: { where: Prisma.PayoutWhereInput; skip: number; take: number }) {
    return Promise.all([
      prisma.payout.findMany({
        where: params.where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: { beneficiary: { select: { id: true, name: true } } },
      }),
      prisma.payout.count({ where: params.where }),
    ]).then(([data, total]) => ({ data, total }));
  },

  // ------------------------------------------------------------------- razao

  /** Soma creditos e debitos de um beneficiario. Nao ha campo "saldo". */
  async sumLedger(churchId: string, beneficiaryId: string) {
    const rows = await prisma.ledgerEntry.groupBy({
      by: ['direction'],
      where: { churchId, beneficiaryId },
      _sum: { amountCents: true },
    });

    const find = (direction: 'CREDIT' | 'DEBIT') =>
      rows.find((row) => row.direction === direction)?._sum.amountCents ?? 0;

    return { creditedCents: find('CREDIT'), paidOutCents: find('DEBIT') };
  },

  sumOrdersBySource(churchId: string, where: Prisma.OrderWhereInput) {
    return prisma.order.groupBy({
      by: ['source'],
      where: { churchId, deletedAt: null, ...where },
      _sum: { totalCents: true },
      _count: { _all: true },
    });
  },

  sumOrderTotals(churchId: string, status: 'PENDING' | 'CONFIRMED') {
    return prisma.order
      .aggregate({ where: { churchId, deletedAt: null, status }, _sum: { totalCents: true } })
      .then((row) => row._sum.totalCents ?? 0);
  },

  async sumCreditsByBeneficiary(churchId: string, occurredAt?: Prisma.DateTimeFilter) {
    const rows = await prisma.ledgerEntry.groupBy({
      by: ['beneficiaryId'],
      where: { churchId, direction: 'CREDIT', ...(occurredAt ? { occurredAt } : {}) },
      _sum: { amountCents: true },
    });

    const beneficiaries = await prisma.beneficiary.findMany({
      where: { id: { in: rows.map((row) => row.beneficiaryId) } },
      select: { id: true, name: true, kind: true },
    });

    const byId = new Map(beneficiaries.map((item) => [item.id, item]));

    return rows.map((row) => ({
      beneficiaryId: row.beneficiaryId,
      beneficiaryName: byId.get(row.beneficiaryId)?.name ?? '—',
      kind: byId.get(row.beneficiaryId)?.kind ?? 'CHURCH',
      creditedCents: row._sum.amountCents ?? 0,
    }));
  },

  // -------------------------------------------------------------- transaccao

  transaction<T>(handler: (tx: Tx) => Promise<T>): Promise<T> {
    return prisma.$transaction(handler);
  },
};
