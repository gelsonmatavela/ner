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
import { hasAtLeastRole, type Role } from '@igreja/shared';
import { AppError, badRequest, conflict, notFound } from '../../lib/errors.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CatalogItemWithRules, OrderWithDetail, Tx } from './revenue.repository.js';
import { revenueRepository } from './revenue.repository.js';
import type {
  Availability,
  CatalogItemDto,
  OrderSummaryDto,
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

/**
 * O que ainda da para levar deste artigo.
 *
 * Duas contas diferentes, consoante o que limita:
 *
 *  - STOCK (artigos fisicos): a coluna `stock` ja e a quantidade que resta --
 *    e descontada quando o dinheiro entra. Nao se volta a subtrair aqui, senao
 *    as compras confirmadas eram contadas duas vezes.
 *  - SEATS (lotacao): `capacity` e fixo, por isso ha que subtrair as
 *    inscricoes. Contam-se tambem as POR PAGAR: uma inscricao a ser paga neste
 *    momento ocupa o lugar, senao duas pessoas pagavam o ultimo bilhete.
 */
function buildAvailability(item: CatalogItemWithRules, taken: number): Availability {
  const maxPerOrder = Math.max(1, item.maxPerOrder);

  if (item.stock !== null) {
    const remaining = Math.max(0, item.stock);
    return {
      kind: 'STOCK',
      remaining,
      total: null,
      taken,
      soldOut: remaining === 0,
      maxPerOrder: Math.min(maxPerOrder, Math.max(1, remaining)),
    };
  }

  if (item.capacity !== null) {
    const remaining = Math.max(0, item.capacity - taken);
    return {
      kind: 'SEATS',
      remaining,
      total: item.capacity,
      taken,
      soldOut: remaining === 0,
      maxPerOrder: Math.min(maxPerOrder, Math.max(1, remaining)),
    };
  }

  return { kind: 'UNLIMITED', remaining: null, total: null, taken, soldOut: false, maxPerOrder };
}

function toCatalogItemDto(item: CatalogItemWithRules, taken = 0): CatalogItemDto {
  return {
    id: item.id,
    source: item.source,
    slug: item.slug,
    name: item.name,
    summary: item.summary,
    description: item.description,
    imageUrl: item.imageUrl,
    priceCents: item.priceCents,
    currency: item.currency,
    active: item.active,
    startsAt: toIso(item.startsAt),
    endsAt: toIso(item.endsAt),
    location: item.location,
    capacity: item.capacity,
    requiresRegistration: item.requiresRegistration,
    stock: item.stock,
    availability: buildAvailability(item, taken),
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

  // Uma unica consulta para a lotacao de todos os artigos da pagina, em vez
  // de uma por artigo.
  const taken = await revenueRepository.countTakenByCatalogItem(
    churchId,
    data.filter((item) => item.capacity !== null).map((item) => item.id),
  );

  return {
    data: data.map((item) => toCatalogItemDto(item, taken.get(item.id) ?? 0)),
    meta: buildPaginationMeta(query, total),
  };
}

/** Pagina de detalhe: o artigo encontra-se pelo slug, que e o que vai no URL. */
export async function getCatalogItem(churchId: string, slug: string): Promise<CatalogItemDto> {
  const item = await revenueRepository.findCatalogItemBySlug(churchId, slug);
  if (!item) throw notFound('Artigo', 'Este artigo nao existe ou ja nao esta disponivel.');

  const taken =
    item.capacity === null
      ? 0
      : ((await revenueRepository.countTakenByCatalogItem(churchId, [item.id])).get(item.id) ?? 0);

  return toCatalogItemDto(item, taken);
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

/** Quem esta a fazer o pedido. Sem sessao, `userId` vem indefinido. */
export interface Actor {
  userId?: string | undefined;
  role?: Role | undefined;
}

const PRIVILEGED: Role = 'TREASURER';

function isPrivileged(actor: Actor | undefined): boolean {
  return Boolean(actor?.role && hasAtLeastRole(actor.role, PRIVILEGED));
}

export async function createOrder(
  churchId: string,
  input: CreateOrderInput,
  actor: Actor = {},
): Promise<OrderDto> {
  // A regra que o resto do fluxo assenta: uma doacao pode ser anonima, uma
  // compra nao. Quem leva um livro, um bilhete ou um curso tem de ter conta --
  // e preciso saber a quem entregar e quem inscrever.
  const temArtigos = input.lines.some((line) => !('donation' in line));
  if (temArtigos && !actor.userId) {
    throw new AppError(
      'UNAUTHENTICATED',
      'Para comprar ou inscrever-se precisa de entrar na sua conta.',
    );
  }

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

      if (item.endsAt && item.endsAt.getTime() < Date.now()) {
        throw conflict(`"${item.name}" ja terminou.`);
      }

      // A disponibilidade e recalculada AQUI, dentro da transaccao, e nao
      // acreditando no que o ecra mostrava: entre ver a pagina e carregar no
      // botao podem ter saido os ultimos lugares.
      const taken =
        item.capacity === null
          ? 0
          : ((await revenueRepository.countTakenByCatalogItem(churchId, [item.id], tx)).get(
              item.id,
            ) ?? 0);

      const availability = buildAvailability(item, taken);

      if (availability.soldOut) {
        throw conflict(
          availability.kind === 'SEATS'
            ? `"${item.name}" ja nao tem lugares.`
            : `"${item.name}" esgotou.`,
          { availability },
        );
      }

      if (availability.remaining !== null && availability.remaining < line.quantity) {
        throw conflict(
          availability.kind === 'SEATS'
            ? `So restam ${availability.remaining} lugares em "${item.name}".`
            : `So restam ${availability.remaining} unidades de "${item.name}".`,
          { available: availability.remaining, requested: line.quantity },
        );
      }

      if (line.quantity > item.maxPerOrder) {
        throw badRequest(`So pode levar ${item.maxPerOrder} de "${item.name}" de cada vez.`, {
          maxPerOrder: item.maxPerOrder,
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
        // Vem do token, nunca do corpo do pedido. Sem sessao, a encomenda
        // fica sem dono -- e e assim que uma doacao se torna anonima.
        ...(actor.userId ? { buyer: { connect: { id: actor.userId } } } : {}),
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

/**
 * Detalhe de uma encomenda. Ve quem a fez, ou quem gere o dinheiro da igreja.
 *
 * Quando nao ha acesso devolve 404 e nao 403: um 403 confirmaria que a
 * encomenda existe, e o id e sequencialmente adivinhavel o suficiente para
 * isso valer alguma coisa a quem procura.
 *
 * Uma encomenda ANONIMA nao tem dono, por isso so a tesouraria a ve. Quem doou
 * sem conta acompanha o pagamento pelo endpoint de estado, que nao expoe
 * nome nem telefone.
 */
export async function getOrder(
  churchId: string,
  orderId: string,
  actor: Actor = {},
): Promise<OrderDto> {
  const order = await revenueRepository.findOrderById(churchId, orderId);
  if (!order) throw notFound('Encomenda', 'Encomenda nao encontrada.');

  const isOwner = Boolean(actor.userId && order.buyerUserId === actor.userId);
  if (!isOwner && !isPrivileged(actor)) {
    throw notFound('Encomenda', 'Encomenda nao encontrada.');
  }

  return toOrderDto(order);
}

/**
 * Resumo publico de uma encomenda, pelo id.
 *
 * Sem controlo de acesso, de proposito: e o unico caminho que uma doacao
 * ANONIMA tem para acompanhar o proprio pagamento. Em troca, nao devolve nada
 * que identifique quem contribuiu -- nem nome, nem telefone, nem nota.
 */
export async function getOrderSummary(churchId: string, orderId: string): Promise<OrderSummaryDto> {
  const order = await revenueRepository.findOrderById(churchId, orderId);
  if (!order) throw notFound('Encomenda', 'Encomenda nao encontrada.');

  return {
    id: order.id,
    reference: order.reference,
    source: order.source,
    status: order.status,
    totalCents: order.totalCents,
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      totalCents: item.totalCents,
    })),
    payment: order.payment
      ? {
          status: order.payment.status,
          amountCents: order.payment.amountCents,
          paidAt: toIso(order.payment.paidAt),
        }
      : null,
  };
}

/** O que esta pessoa comprou, doou ou em que se inscreveu. */
export async function listMyOrders(
  userId: string,
  query: { page: number; pageSize: number },
): Promise<Paginated<OrderDto>> {
  const { skip, take } = toSkipTake(query);
  const { data, total } = await revenueRepository.findOrdersByBuyer({
    buyerUserId: userId,
    skip,
    take,
  });

  return { data: data.map(toOrderDto), meta: buildPaginationMeta(query, total) };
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

/**
 * Encomenda de um servico prestado por pessoa, nao por artigo do catalogo.
 *
 * Existe para a terapia poder cobrar uma consulta sem abrir um segundo caminho
 * para o dinheiro entrar: a encomenda nasce aqui, com a mesma referencia, o
 * mesmo pagamento, a mesma razao e as mesmas liquidacoes de tudo o resto.
 *
 * NAO e uma rota. E chamada de dentro do servidor, e o `amountCents` chega ja
 * decidido por quem a chama a partir dos seus proprios dados -- no caso da
 * terapia, o preco do perfil do psicologo. A regra de ouro do modulo mantem-se
 * intacta: o preco NUNCA vem do formulario.
 *
 * Valor zero devolve null: um voluntario que nao cobra nao gera encomenda
 * nenhuma, e a consulta segue sem passar pelo ecra de pagamento.
 */
export async function createServiceOrder(
  churchId: string,
  input: {
    description: string;
    amountCents: number;
    buyerUserId: string;
    buyerName?: string | undefined;
    buyerPhone?: string | undefined;
  },
): Promise<OrderDto | null> {
  if (input.amountCents <= 0) return null;

  const order = await revenueRepository.transaction(async (tx) => {
    const churchBeneficiary = await ensureChurchBeneficiary(churchId, tx);

    return tx.order.create({
      data: {
        church: { connect: { id: churchId } },
        reference: buildReference('ORD'),
        source: 'SERVICE',
        totalCents: input.amountCents,
        status: 'PENDING',
        buyer: { connect: { id: input.buyerUserId } },
        ...(input.buyerName ? { buyerName: input.buyerName } : {}),
        ...(input.buyerPhone ? { buyerPhone: input.buyerPhone } : {}),
        items: {
          create: [
            {
              description: input.description,
              quantity: 1,
              unitPriceCents: input.amountCents,
              totalCents: input.amountCents,
              splits: {
                // Tudo para a igreja. Se um dia um psicologo passar a receber
                // parte, e aqui que entra -- como ja acontece com os artistas.
                create: [
                  {
                    basisPoints: BASIS_POINTS_TOTAL,
                    amountCents: input.amountCents,
                    beneficiary: { connect: { id: churchBeneficiary.id } },
                  },
                ],
              },
            },
          ],
        },
        payment: {
          create: {
            church: { connect: { id: churchId } },
            method: 'MPESA',
            amountCents: input.amountCents,
            ...(input.buyerPhone ? { payerPhone: input.buyerPhone } : {}),
          },
        },
      },
      include: {
        items: {
          include: { splits: { include: { beneficiary: { select: { id: true, name: true } } } } },
          orderBy: { createdAt: 'asc' },
        },
        payment: true,
      },
    });
  });

  return toOrderDto(order as OrderWithDetail);
}
