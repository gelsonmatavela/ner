/**
 * Regras do dinheiro.
 *
 * Tres invariantes que este ficheiro existe para garantir:
 *
 *  1. O preco vem SEMPRE do catalogo, nunca do cliente. Quem faz o pedido diz
 *     o que quer e quantos, nao quanto custa.
 *  2. As parcelas de cada linha somam exactamente o total da linha, e a
 *     divisao usada fica congelada na venda (mudar a percentagem do artista
 *     amanha nao reescreve o que ja foi vendido).
 *  3. Um pagamento credita a razao UMA vez. Se o webhook repetir, a segunda
 *     chamada devolve o mesmo resultado sem criar dinheiro novo.
 */
import { randomBytes } from 'node:crypto';
import type { Paginated } from '@igreja/shared';
import {
  BASIS_POINTS_TOTAL,
  buildPaginationMeta,
  splitAmount,
  toSkipTake,
  type SplitShare,
} from '@igreja/shared';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CatalogItemWithRules, OrderWithDetail, Tx } from './revenue.repository.js';
import { revenueRepository } from './revenue.repository.js';
import type {
  CatalogItemDto,
  ConfirmPaymentInput,
  CreateBeneficiaryInput,
  CreateCatalogItemInput,
  CreateOrderInput,
  ListOrdersQuery,
  OrderDto,
} from './revenue.schemas.js';

// ---------------------------------------------------------------- utilitarios

/** VN-2026-7KQ3F1. Curta de propósito: vai num SMS e dita-se ao telefone. */
export function buildReference(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `${prefix}-${year}-${suffix}`;
}

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

// ------------------------------------------------------------------ mapeadores

function toCatalogItemDto(item: CatalogItemWithRules): CatalogItemDto {
  return {
    id: item.id,
    source: item.source,
    slug: item.slug,
    name: item.name,
    summary: item.summary,
    priceCents: item.priceCents,
    currency: item.currency,
    active: item.active,
    startsAt: toIso(item.startsAt),
    capacity: item.capacity,
    requiresRegistration: item.requiresRegistration,
    stock: item.stock,
    splitRules: item.splitRules.map((rule) => ({
      beneficiaryId: rule.beneficiaryId,
      beneficiaryName: rule.beneficiary.name,
      basisPoints: rule.basisPoints,
    })),
  };
}

export function toOrderDto(order: OrderWithDetail): OrderDto {
  return {
    id: order.id,
    reference: order.reference,
    source: order.source,
    status: order.status,
    totalCents: order.totalCents,
    currency: order.currency,
    buyerName: order.buyerName,
    buyerPhone: order.buyerPhone,
    confirmedAt: toIso(order.confirmedAt),
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      totalCents: item.totalCents,
      donationPurpose: item.donationPurpose,
      campaignId: item.campaignId,
      splits: item.splits.map((split) => ({
        beneficiaryId: split.beneficiaryId,
        beneficiaryName: split.beneficiary.name,
        basisPoints: split.basisPoints,
        amountCents: split.amountCents,
      })),
    })),
    payment: order.payment
      ? {
          id: order.payment.id,
          method: order.payment.method,
          status: order.payment.status,
          amountCents: order.payment.amountCents,
          providerRef: order.payment.providerRef,
          paidAt: toIso(order.payment.paidAt),
        }
      : null,
  };
}

// ---------------------------------------------------------------- beneficiarios

/**
 * Toda a igreja tem um beneficiario proprio: o destino de tudo o que nao e
 * dividido com ninguem. E criado na primeira vez que faz falta.
 */
async function ensureChurchBeneficiary(churchId: string, tx: Tx) {
  const existing = await revenueRepository.findChurchBeneficiary(churchId, tx);
  if (existing) return existing;

  return revenueRepository.createBeneficiary(
    {
      church: { connect: { id: churchId } },
      kind: 'CHURCH',
      name: 'Igreja',
      isChurchDefault: true,
    },
    tx,
  );
}

export async function listBeneficiaries(churchId: string) {
  const rows = await revenueRepository.findBeneficiaries(churchId);
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    payoutPhone: row.payoutPhone,
    isChurchDefault: row.isChurchDefault,
    active: row.active,
  }));
}

export async function createBeneficiary(churchId: string, input: CreateBeneficiaryInput) {
  const row = await revenueRepository.createBeneficiary({
    church: { connect: { id: churchId } },
    kind: input.kind,
    name: input.name,
    ...(input.payoutPhone ? { payoutPhone: input.payoutPhone } : {}),
    ...(input.userId ? { user: { connect: { id: input.userId } } } : {}),
  });

  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    payoutPhone: row.payoutPhone,
    isChurchDefault: row.isChurchDefault,
    active: row.active,
  };
}

export async function getBeneficiaryBalance(churchId: string, beneficiaryId: string) {
  const beneficiary = await revenueRepository.findBeneficiaryById(churchId, beneficiaryId);
  if (!beneficiary) throw notFound('Beneficiario', 'Beneficiario nao encontrado.');

  const { creditedCents, paidOutCents } = await revenueRepository.sumLedger(
    churchId,
    beneficiaryId,
  );

  return {
    beneficiary: {
      id: beneficiary.id,
      kind: beneficiary.kind,
      name: beneficiary.name,
      payoutPhone: beneficiary.payoutPhone,
      isChurchDefault: beneficiary.isChurchDefault,
      active: beneficiary.active,
    },
    creditedCents,
    paidOutCents,
    balanceCents: creditedCents - paidOutCents,
  };
}

// -------------------------------------------------------------------- catalogo

export async function listCatalogItems(
  churchId: string,
  query: { page: number; pageSize: number; source?: string; active?: boolean },
): Promise<Paginated<CatalogItemDto>> {
  const where: Prisma.CatalogItemWhereInput = { churchId };
  if (query.source) where.source = query.source as Prisma.CatalogItemWhereInput['source'];
  if (query.active !== undefined) where.active = query.active;

  const { skip, take } = toSkipTake(query);
  const { data, total } = await revenueRepository.findCatalogItems({ where, skip, take });

  return {
    data: data.map(toCatalogItemDto),
    meta: buildPaginationMeta(query, total),
  };
}

export async function createCatalogItem(churchId: string, input: CreateCatalogItemInput) {
  // As regras de divisao sao validadas AQUI, na escrita, para nunca existir no
  // catalogo um artigo cuja divisao nao fecha em 100%.
  if (input.splits && input.splits.length > 0) {
    const total = input.splits.reduce((sum, split) => sum + split.basisPoints, 0);
    if (total !== BASIS_POINTS_TOTAL) {
      throw badRequest(
        `As partes tem de somar 100% (${BASIS_POINTS_TOTAL} pontos base). Somam ${total}.`,
        { basisPoints: total },
      );
    }

    const known = await revenueRepository.findBeneficiaries(churchId);
    const knownIds = new Set(known.map((item) => item.id));
    const unknown = input.splits.filter((split) => !knownIds.has(split.beneficiaryId));
    if (unknown.length > 0) {
      throw badRequest('Ha beneficiarios na divisao que nao pertencem a esta igreja.', {
        beneficiaryIds: unknown.map((split) => split.beneficiaryId),
      });
    }
  }

  const item = await revenueRepository.createCatalogItem({
    church: { connect: { id: churchId } },
    source: input.source,
    slug: input.slug,
    name: input.name,
    priceCents: input.priceCents,
    requiresRegistration: input.requiresRegistration,
    ...(input.summary ? { summary: input.summary } : {}),
    ...(input.startsAt ? { startsAt: new Date(input.startsAt) } : {}),
    ...(input.endsAt ? { endsAt: new Date(input.endsAt) } : {}),
    ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
    ...(input.stock !== undefined ? { stock: input.stock } : {}),
    ...(input.splits && input.splits.length > 0
      ? {
          splitRules: {
            create: input.splits.map((split) => ({
              basisPoints: split.basisPoints,
              beneficiary: { connect: { id: split.beneficiaryId } },
            })),
          },
        }
      : {}),
  });

  return toCatalogItemDto(item);
}

// ------------------------------------------------------------------ encomendas

interface PreparedLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  catalogItemId?: string;
  campaignId?: string;
  donationPurpose?: 'TITHE' | 'OFFERING' | 'CAMPAIGN';
  source: Prisma.OrderCreateInput['source'];
  shares: SplitShare[];
}

/** Partes de um artigo: as suas regras, ou tudo para a igreja. */
function sharesFor(item: CatalogItemWithRules, churchBeneficiaryId: string): SplitShare[] {
  if (item.splitRules.length === 0) {
    return [{ key: churchBeneficiaryId, basisPoints: BASIS_POINTS_TOTAL }];
  }
  return item.splitRules.map((rule) => ({
    key: rule.beneficiaryId,
    basisPoints: rule.basisPoints,
  }));
}

export async function createOrder(churchId: string, input: CreateOrderInput): Promise<OrderDto> {
  const order = await revenueRepository.transaction(async (tx) => {
    const churchBeneficiary = await ensureChurchBeneficiary(churchId, tx);
    const lines: PreparedLine[] = [];

    for (const line of input.lines) {
      if ('donation' in line) {
        lines.push({
          description:
            line.donation.purpose === 'TITHE'
              ? 'Dizimo'
              : line.donation.purpose === 'OFFERING'
                ? 'Oferta'
                : 'Campanha',
          quantity: 1,
          unitPriceCents: line.donation.amountCents,
          totalCents: line.donation.amountCents,
          donationPurpose: line.donation.purpose,
          source: 'DONATION',
          shares: [{ key: churchBeneficiary.id, basisPoints: BASIS_POINTS_TOTAL }],
          ...(line.donation.campaignId ? { campaignId: line.donation.campaignId } : {}),
        });
        continue;
      }

      const item = await revenueRepository.findCatalogItemById(churchId, line.catalogItemId, tx);
      if (!item) throw notFound('Artigo', 'Artigo do catalogo nao encontrado nesta igreja.');
      if (!item.active) throw conflict(`"${item.name}" ja nao esta disponivel.`);

      if (item.stock !== null && item.stock < line.quantity) {
        throw conflict(`Nao ha stock suficiente de "${item.name}".`, {
          available: item.stock,
          requested: line.quantity,
        });
      }

      // O preco vem do catalogo. O cliente nunca o envia.
      lines.push({
        description: item.name,
        quantity: line.quantity,
        unitPriceCents: item.priceCents,
        totalCents: item.priceCents * line.quantity,
        catalogItemId: item.id,
        source: item.source,
        shares: sharesFor(item, churchBeneficiary.id),
      });
    }

    const totalCents = lines.reduce((sum, line) => sum + line.totalCents, 0);
    // A fonte da encomenda e a da primeira linha: misturar doacao com loja na
    // mesma encomenda e possivel, mas o relatorio agrupa pela principal.
    const source = lines[0]!.source;

    const created = await tx.order.create({
      data: {
        church: { connect: { id: churchId } },
        reference: buildReference('ORD'),
        source,
        totalCents,
        status: totalCents === 0 ? 'CONFIRMED' : 'PENDING',
        ...(totalCents === 0 ? { confirmedAt: new Date() } : {}),
        ...(input.buyerName ? { buyerName: input.buyerName } : {}),
        ...(input.buyerPhone ? { buyerPhone: input.buyerPhone } : {}),
        ...(input.note ? { note: input.note } : {}),
        ...(input.buyerUserId ? { buyer: { connect: { id: input.buyerUserId } } } : {}),
        items: {
          create: lines.map((line) => ({
            description: line.description,
            quantity: line.quantity,
            unitPriceCents: line.unitPriceCents,
            totalCents: line.totalCents,
            ...(line.donationPurpose ? { donationPurpose: line.donationPurpose } : {}),
            ...(line.catalogItemId ? { catalogItem: { connect: { id: line.catalogItemId } } } : {}),
            ...(line.campaignId ? { campaign: { connect: { id: line.campaignId } } } : {}),
            splits: {
              create: splitAmount(line.totalCents, line.shares).map((split) => ({
                basisPoints: split.basisPoints,
                amountCents: split.amountCents,
                beneficiary: { connect: { id: split.key } },
              })),
            },
          })),
        },
        // Gratuito nao gera pagamento nenhum: um culto aberto regista a
        // inscricao e fica por aqui.
        ...(totalCents > 0
          ? {
              payment: {
                create: {
                  church: { connect: { id: churchId } },
                  method: input.method ?? 'MPESA',
                  amountCents: totalCents,
                  ...(input.buyerPhone ? { payerPhone: input.buyerPhone } : {}),
                },
              },
            }
          : {}),
      },
      include: {
        items: {
          include: { splits: { include: { beneficiary: { select: { id: true, name: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
        payment: true,
      },
    });

    // Encomenda gratuita ja nasce confirmada -- a razao e creditada na hora
    // (com valores a zero, mas o registo fica, e a frequencia conta-se).
    if (totalCents === 0) {
      await creditLedger(tx, churchId, created as OrderWithDetail);
    }

    return created;
  });

  return toOrderDto(order as OrderWithDetail);
}

export async function getOrder(churchId: string, orderId: string): Promise<OrderDto> {
  const order = await revenueRepository.findOrderById(churchId, orderId);
  if (!order) throw notFound('Encomenda', 'Encomenda nao encontrada.');
  return toOrderDto(order);
}

export async function listOrders(
  churchId: string,
  query: ListOrdersQuery,
): Promise<Paginated<OrderDto>> {
  const where: Prisma.OrderWhereInput = { churchId };
  if (query.source) where.source = query.source;
  if (query.status) where.status = query.status;

  const { skip, take } = toSkipTake(query);
  const { data, total } = await revenueRepository.findOrders({ where, skip, take });

  return { data: data.map(toOrderDto), meta: buildPaginationMeta(query, total) };
}

// -------------------------------------------------------------- confirmacao

/**
 * Credita cada parcela da encomenda ao seu beneficiario.
 *
 * A coluna orderItemSplitId da razao e UNICA: se esta funcao correr duas vezes
 * para a mesma encomenda, a base de dados recusa a segunda. A idempotencia nao
 * depende de o codigo se lembrar -- esta no esquema.
 */
export async function creditLedger(
  tx: Tx,
  churchId: string,
  order: OrderWithDetail,
): Promise<void> {
  const rows: Prisma.LedgerEntryCreateManyInput[] = [];

  for (const item of order.items) {
    for (const split of item.splits) {
      rows.push({
        churchId,
        beneficiaryId: split.beneficiaryId,
        direction: 'CREDIT',
        amountCents: split.amountCents,
        source: order.source,
        description: `${order.reference} · ${item.description}`,
        orderItemSplitId: split.id,
      });
    }
  }

  if (rows.length === 0) return;

  // skipDuplicates: se uma parcela ja tiver sido creditada, ignora-a em vez de
  // rebentar -- o resto da confirmacao continua.
  await tx.ledgerEntry.createMany({ data: rows, skipDuplicates: true });
}

export async function confirmPayment(
  churchId: string,
  orderId: string,
  input: ConfirmPaymentInput,
): Promise<OrderDto> {
  const order = await revenueRepository.transaction(async (tx) => {
    const current = await revenueRepository.findOrderById(churchId, orderId, tx);
    if (!current) throw notFound('Encomenda', 'Encomenda nao encontrada.');

    if (current.totalCents === 0 || !current.payment) {
      throw badRequest('Esta encomenda e gratuita: nao ha pagamento a confirmar.');
    }

    // Repeticao do mesmo comprovativo: devolve o estado actual, sem creditar
    // nada outra vez. E o caso normal quando o webhook do provedor repete.
    if (current.payment.status === 'PAID') {
      if (current.payment.providerRef && current.payment.providerRef !== input.providerRef) {
        throw conflict('Esta encomenda ja foi paga com outro comprovativo.', {
          providerRef: current.payment.providerRef,
        });
      }
      return current;
    }

    if (current.status === 'CANCELLED' || current.status === 'REFUNDED') {
      throw conflict('Esta encomenda ja foi cancelada ou reembolsada.');
    }

    // O mesmo comprovativo noutra encomenda e erro de quem chama, nao repeticao.
    const clash = await revenueRepository.findPaymentByProviderRef(churchId, input.providerRef, tx);
    if (clash && clash.orderId !== orderId) {
      throw conflict('Este comprovativo ja foi usado noutra encomenda.', {
        orderId: clash.orderId,
      });
    }

    const paidAt = input.paidAt ? new Date(input.paidAt) : new Date();

    await tx.payment.update({
      where: { id: current.payment.id },
      data: { status: 'PAID', providerRef: input.providerRef, paidAt },
    });

    await tx.order.update({
      where: { id: orderId },
      data: { status: 'CONFIRMED', confirmedAt: paidAt },
    });

    // Baixa o stock so quando o dinheiro entra, nunca na reserva.
    for (const item of current.items) {
      if (!item.catalogItemId) continue;
      await tx.catalogItem.updateMany({
        where: { id: item.catalogItemId, churchId, stock: { not: null } },
        data: { stock: { decrement: item.quantity } },
      });
    }

    await creditLedger(tx, churchId, current);

    return revenueRepository.findOrderById(churchId, orderId, tx);
  });

  return toOrderDto(order as OrderWithDetail);
}

// ------------------------------------------------------------------ relatorio

export async function getRevenueSummary(churchId: string) {
  const [bySource, confirmedTotalCents, pendingTotalCents, byBeneficiary] = await Promise.all([
    revenueRepository.sumOrdersBySource(churchId, { status: 'CONFIRMED' }),
    revenueRepository.sumOrderTotals(churchId, 'CONFIRMED'),
    revenueRepository.sumOrderTotals(churchId, 'PENDING'),
    revenueRepository.sumCreditsByBeneficiary(churchId),
  ]);

  return {
    confirmedTotalCents,
    pendingTotalCents,
    bySource: bySource.map((row) => ({
      source: row.source,
      totalCents: row._sum.totalCents ?? 0,
      orderCount: row._count._all,
    })),
    byBeneficiary,
  };
}
