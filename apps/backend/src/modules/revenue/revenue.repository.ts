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

  findPaymentByProviderRef(churchId: string, providerRef: string, tx: Tx = prisma) {
    return tx.payment.findFirst({ where: { churchId, providerRef } });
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
