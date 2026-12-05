import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../lib/errors.js';

/**
 * Testes do fluxo do dinheiro com o repositorio substituido.
 *
 * O objectivo nao e testar o Prisma: e provar as tres regras que o servico
 * existe para garantir -- o preco vem do catalogo, a divisao fecha ao centavo,
 * e confirmar duas vezes nao cria dinheiro.
 */

const repository = vi.hoisted(() => ({
  findBeneficiaries: vi.fn(),
  findBeneficiaryById: vi.fn(),
  findChurchBeneficiary: vi.fn(),
  createBeneficiary: vi.fn(),
  findCatalogItems: vi.fn(),
  findCatalogItemById: vi.fn(),
  findCatalogItemBySlug: vi.fn(),
  countTakenByCatalogItem: vi.fn(),
  findOrdersByBuyer: vi.fn(),
  createCatalogItem: vi.fn(),
  findOrderById: vi.fn(),
  findOrders: vi.fn(),
  findPaymentByProviderRef: vi.fn(),
  sumLedger: vi.fn(),
  sumOrdersBySource: vi.fn(),
  sumOrderTotals: vi.fn(),
  sumCreditsByBeneficiary: vi.fn(),
  transaction: vi.fn(),
}));

/** Substituto do cliente Prisma dentro da transaccao. */
const tx = vi.hoisted(() => ({
  order: { create: vi.fn(), update: vi.fn() },
  payment: { update: vi.fn() },
  catalogItem: { updateMany: vi.fn() },
  ledgerEntry: { createMany: vi.fn() },
}));

vi.mock('./revenue.repository.js', () => ({ revenueRepository: repository }));

const { confirmPayment, createCatalogItem, createOrder, getOrder } = await import(
  './revenue.service.js',
);

const CHURCH = 'church-1';
/** Comprar exige conta; so as doacoes passam sem ela. */
const COMPRADOR = { userId: 'user-1' };
const CHURCH_BENEFICIARY = { id: 'ben-igreja', name: 'Igreja', isChurchDefault: true };
const SINGER = { id: 'ben-cantor', name: 'Coro NER' };

/** Uma encomenda tal como o repositorio a devolveria. */
function orderRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    reference: 'ORD-2026-ABC123',
    source: 'DIGITAL',
    status: 'PENDING',
    totalCents: 100_000,
    currency: 'MZN',
    buyerName: 'Maria',
    buyerPhone: '+258841234567',
    confirmedAt: null,
    createdAt: new Date('2026-12-05T10:00:00.000Z'),
    items: [
      {
        id: 'item-1',
        description: 'Album NER',
        quantity: 1,
        unitPriceCents: 100_000,
        totalCents: 100_000,
        donationPurpose: null,
        campaignId: null,
        catalogItemId: 'cat-1',
        splits: [
          {
            id: 'split-1',
            beneficiaryId: SINGER.id,
            basisPoints: 7000,
            amountCents: 70_000,
            beneficiary: { id: SINGER.id, name: SINGER.name },
          },
          {
            id: 'split-2',
            beneficiaryId: CHURCH_BENEFICIARY.id,
            basisPoints: 3000,
            amountCents: 30_000,
            beneficiary: { id: CHURCH_BENEFICIARY.id, name: CHURCH_BENEFICIARY.name },
          },
        ],
      },
    ],
    payment: {
      id: 'pay-1',
      method: 'MPESA',
      status: 'PENDING',
      amountCents: 100_000,
      providerRef: null,
      paidAt: null,
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  repository.findChurchBeneficiary.mockResolvedValue(CHURCH_BENEFICIARY);
  repository.transaction.mockImplementation((handler: (t: unknown) => unknown) => handler(tx));
  tx.order.create.mockImplementation(() => orderRow());
  tx.ledgerEntry.createMany.mockResolvedValue({ count: 2 });
  repository.countTakenByCatalogItem.mockResolvedValue(new Map());
});

describe('createOrder', () => {
  it('usa o preco do catalogo e ignora o que o cliente mandar', async () => {
    repository.findCatalogItemById.mockResolvedValue({
      id: 'cat-1',
      name: 'Album NER',
      source: 'DIGITAL',
      priceCents: 100_000,
      active: true,
      stock: null,
      capacity: null,
      endsAt: null,
      maxPerOrder: 10,
      splitRules: [],
    });

    await createOrder(
      CHURCH,
      { lines: [{ catalogItemId: 'cat-1', quantity: 2, priceCents: 1 } as never] },
      COMPRADOR,
    );

    const created = tx.order.create.mock.calls[0]![0] as {
      data: { totalCents: number; items: { create: { unitPriceCents: number }[] } };
    };

    // 2 x 1.000,00 MT, nunca os 0,01 MT que o cliente tentou enviar.
    expect(created.data.totalCents).toBe(200_000);
    expect(created.data.items.create[0]!.unitPriceCents).toBe(100_000);
  });

  it('divide a venda de musica entre o cantor e a igreja, ao centavo', async () => {
    repository.findCatalogItemById.mockResolvedValue({
      id: 'cat-1',
      name: 'Album NER',
      source: 'DIGITAL',
      priceCents: 33_333,
      active: true,
      stock: null,
      capacity: null,
      endsAt: null,
      maxPerOrder: 10,
      splitRules: [
        { beneficiaryId: SINGER.id, basisPoints: 7000, beneficiary: SINGER },
        {
          beneficiaryId: CHURCH_BENEFICIARY.id,
          basisPoints: 3000,
          beneficiary: CHURCH_BENEFICIARY,
        },
      ],
    });

    await createOrder(CHURCH, { lines: [{ catalogItemId: 'cat-1', quantity: 1 }] }, COMPRADOR);

    const created = tx.order.create.mock.calls[0]![0] as {
      data: { items: { create: { splits: { create: { amountCents: number }[] } }[] } };
    };
    const splits = created.data.items.create[0]!.splits.create;

    expect(splits.map((split) => split.amountCents)).toEqual([23_333, 10_000]);
    expect(splits.reduce((sum, split) => sum + split.amountCents, 0)).toBe(33_333);
  });

  it('manda a doacao toda para a igreja', async () => {
    await createOrder(CHURCH, {
      lines: [{ donation: { purpose: 'TITHE', amountCents: 50_000 } }],
    });

    const created = tx.order.create.mock.calls[0]![0] as {
      data: {
        source: string;
        items: { create: { splits: { create: { beneficiary: { connect: { id: string } } }[] } }[] };
      };
    };

    expect(created.data.source).toBe('DONATION');
    expect(created.data.items.create[0]!.splits.create).toHaveLength(1);
    expect(created.data.items.create[0]!.splits.create[0]!.beneficiary.connect.id).toBe(
      CHURCH_BENEFICIARY.id,
    );
  });

  it('um encontro gratuito nasce confirmado e sem pagamento', async () => {
    repository.findCatalogItemById.mockResolvedValue({
      id: 'cat-livre',
      name: 'Palestra aberta',
      source: 'EVENT_TICKET',
      priceCents: 0,
      active: true,
      stock: null,
      capacity: null,
      endsAt: null,
      maxPerOrder: 10,
      splitRules: [],
    });
    tx.order.create.mockImplementation(() =>
      orderRow({ status: 'CONFIRMED', totalCents: 0, payment: null, items: [] }),
    );

    await createOrder(CHURCH, { lines: [{ catalogItemId: 'cat-livre', quantity: 1 }] }, COMPRADOR);

    const created = tx.order.create.mock.calls[0]![0] as {
      data: { status: string; totalCents: number; payment?: unknown };
    };

    expect(created.data.totalCents).toBe(0);
    expect(created.data.status).toBe('CONFIRMED');
    expect(created.data.payment).toBeUndefined();
  });

  it('recusa comprar mais do que o stock disponivel', async () => {
    repository.findCatalogItemById.mockResolvedValue({
      id: 'cat-1',
      name: 'Mel da machamba',
      source: 'PRODUCT',
      priceCents: 35_000,
      active: true,
      stock: 2,
      capacity: null,
      endsAt: null,
      maxPerOrder: 10,
      splitRules: [],
    });

    const error = await createOrder(
      CHURCH,
      { lines: [{ catalogItemId: 'cat-1', quantity: 5 }] },
      COMPRADOR,
    ).catch((e) => e);

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(409);
  });

  it('recusa um artigo de outra igreja', async () => {
    repository.findCatalogItemById.mockResolvedValue(null);

    await expect(
      createOrder(CHURCH, { lines: [{ catalogItemId: 'de-outra-igreja', quantity: 1 }] }, COMPRADOR),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('confirmPayment', () => {
  it('credita cada beneficiario uma vez e confirma a encomenda', async () => {
    // Duas leituras: o estado antes de confirmar e o estado depois.
    repository.findOrderById.mockResolvedValueOnce(orderRow()).mockResolvedValueOnce(
      orderRow({
        status: 'CONFIRMED',
        payment: { ...orderRow().payment, status: 'PAID', providerRef: 'MP123' },
      }),
    );
    repository.findPaymentByProviderRef.mockResolvedValue(null);

    const result = await confirmPayment(CHURCH, 'order-1', { providerRef: 'MP123' });

    expect(result.status).toBe('CONFIRMED');
    expect(tx.payment.update).toHaveBeenCalledOnce();

    const entries = tx.ledgerEntry.createMany.mock.calls[0]![0] as {
      data: { amountCents: number; orderItemSplitId: string; direction: string }[];
      skipDuplicates: boolean;
    };

    expect(entries.data).toHaveLength(2);
    expect(entries.data.map((row) => row.amountCents)).toEqual([70_000, 30_000]);
    // A ligacao a parcela e o que impede um segundo credito: a coluna e unica.
    expect(entries.data.every((row) => row.orderItemSplitId)).toBe(true);
    expect(entries.skipDuplicates).toBe(true);
  });

  it('repetir o mesmo comprovativo nao credita outra vez', async () => {
    const paid = orderRow({
      status: 'CONFIRMED',
      payment: { ...orderRow().payment, status: 'PAID', providerRef: 'MP123' },
    });
    repository.findOrderById.mockResolvedValue(paid);

    const result = await confirmPayment(CHURCH, 'order-1', { providerRef: 'MP123' });

    expect(result.status).toBe('CONFIRMED');
    expect(tx.ledgerEntry.createMany).not.toHaveBeenCalled();
    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  it('recusa um comprovativo diferente numa encomenda ja paga', async () => {
    repository.findOrderById.mockResolvedValue(
      orderRow({
        status: 'CONFIRMED',
        payment: { ...orderRow().payment, status: 'PAID', providerRef: 'MP123' },
      }),
    );

    await expect(confirmPayment(CHURCH, 'order-1', { providerRef: 'OUTRO' })).rejects.toMatchObject(
      { status: 409 },
    );
  });

  it('recusa um comprovativo ja usado noutra encomenda', async () => {
    repository.findOrderById.mockResolvedValue(orderRow());
    repository.findPaymentByProviderRef.mockResolvedValue({ id: 'pay-9', orderId: 'order-9' });

    await expect(confirmPayment(CHURCH, 'order-1', { providerRef: 'MP123' })).rejects.toMatchObject(
      { status: 409 },
    );
  });

  it('nao ha nada a confirmar numa encomenda gratuita', async () => {
    repository.findOrderById.mockResolvedValue(orderRow({ totalCents: 0, payment: null }));

    await expect(confirmPayment(CHURCH, 'order-1', { providerRef: 'MP123' })).rejects.toMatchObject(
      { status: 400 },
    );
  });

  it('baixa o stock so quando o dinheiro entra', async () => {
    repository.findOrderById.mockResolvedValue(orderRow());
    repository.findPaymentByProviderRef.mockResolvedValue(null);

    await confirmPayment(CHURCH, 'order-1', { providerRef: 'MP123' });

    expect(tx.catalogItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { stock: { decrement: 1 } } }),
    );
  });
});

describe('createCatalogItem', () => {
  it('recusa uma divisao que nao soma 100%', async () => {
    repository.findBeneficiaries.mockResolvedValue([CHURCH_BENEFICIARY, SINGER]);

    const error = await createCatalogItem(CHURCH, {
      source: 'DIGITAL',
      slug: 'album',
      name: 'Album',
      priceCents: 100_000,
      requiresRegistration: false,
      splits: [
        { beneficiaryId: SINGER.id, basisPoints: 7000 },
        { beneficiaryId: CHURCH_BENEFICIARY.id, basisPoints: 2000 },
      ],
    }).catch((e) => e);

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(400);
    expect(repository.createCatalogItem).not.toHaveBeenCalled();
  });

  it('recusa beneficiarios de outra igreja', async () => {
    repository.findBeneficiaries.mockResolvedValue([CHURCH_BENEFICIARY]);

    await expect(
      createCatalogItem(CHURCH, {
        source: 'DIGITAL',
        slug: 'album',
        name: 'Album',
        priceCents: 100_000,
        requiresRegistration: false,
        splits: [{ beneficiaryId: 'intruso', basisPoints: 10_000 }],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

// ---------------------------------------------------------------- conta e acesso

describe('quem precisa de conta', () => {
  function artigo(overrides: Record<string, unknown> = {}) {
    return {
      id: 'cat-1',
      name: 'Mel da machamba',
      source: 'PRODUCT',
      priceCents: 35_000,
      active: true,
      stock: 10,
      capacity: null,
      endsAt: null,
      maxPerOrder: 10,
      splitRules: [],
      ...overrides,
    };
  }

  it('deixa doar sem conta -- e a doacao fica anonima', async () => {
    await createOrder(CHURCH, {
      lines: [{ donation: { purpose: 'TITHE', amountCents: 50_000 } }],
    });

    const criada = tx.order.create.mock.calls[0]![0] as { data: { buyer?: unknown } };
    expect(criada.data.buyer).toBeUndefined();
  });

  it('liga a doacao a pessoa quando ha sessao aberta', async () => {
    await createOrder(
      CHURCH,
      { lines: [{ donation: { purpose: 'TITHE', amountCents: 50_000 } }] },
      COMPRADOR,
    );

    const criada = tx.order.create.mock.calls[0]![0] as {
      data: { buyer: { connect: { id: string } } };
    };
    // Com sessao, a tesouraria sabe de quem veio o dizimo.
    expect(criada.data.buyer.connect.id).toBe('user-1');
  });

  it('nao deixa comprar um artigo sem conta', async () => {
    repository.findCatalogItemById.mockResolvedValue(artigo());

    const erro = await createOrder(CHURCH, {
      lines: [{ catalogItemId: 'cat-1', quantity: 1 }],
    }).catch((e) => e);

    expect(erro).toBeInstanceOf(AppError);
    expect(erro.status).toBe(401);
    // Recusa ANTES de abrir a transaccao: nada chega a base de dados.
    expect(repository.transaction).not.toHaveBeenCalled();
  });

  it('nao deixa o cliente declarar que a compra foi de outra pessoa', async () => {
    repository.findCatalogItemById.mockResolvedValue(artigo());

    await createOrder(
      CHURCH,
      { lines: [{ catalogItemId: 'cat-1', quantity: 1 }], buyerUserId: 'o-pastor' } as never,
      COMPRADOR,
    );

    const criada = tx.order.create.mock.calls[0]![0] as {
      data: { buyer: { connect: { id: string } } };
    };
    expect(criada.data.buyer.connect.id).toBe('user-1');
  });
});

describe('lugares limitados', () => {
  function reuniao(overrides: Record<string, unknown> = {}) {
    return {
      id: 'cat-reuniao',
      name: 'Conferencia de casais',
      source: 'EVENT_TICKET',
      priceCents: 50_000,
      active: true,
      stock: null,
      capacity: 50,
      endsAt: null,
      maxPerOrder: 4,
      splitRules: [],
      ...overrides,
    };
  }

  it('recusa quando a lotacao esta esgotada', async () => {
    repository.findCatalogItemById.mockResolvedValue(reuniao());
    repository.countTakenByCatalogItem.mockResolvedValue(new Map([['cat-reuniao', 50]]));

    const erro = await createOrder(
      CHURCH,
      { lines: [{ catalogItemId: 'cat-reuniao', quantity: 1 }] },
      COMPRADOR,
    ).catch((e) => e);

    expect(erro.status).toBe(409);
    expect(erro.message).toMatch(/lugares/);
  });

  it('conta as inscricoes por pagar como lugares ocupados', async () => {
    // Senao duas pessoas pagavam o ultimo bilhete ao mesmo tempo.
    repository.findCatalogItemById.mockResolvedValue(reuniao());
    repository.countTakenByCatalogItem.mockResolvedValue(new Map([['cat-reuniao', 48]]));

    const erro = await createOrder(
      CHURCH,
      { lines: [{ catalogItemId: 'cat-reuniao', quantity: 3 }] },
      COMPRADOR,
    ).catch((e) => e);

    expect(erro.status).toBe(409);
    expect(erro.message).toMatch(/So restam 2 lugares/);
  });

  it('recusa levar mais do que o maximo por encomenda', async () => {
    repository.findCatalogItemById.mockResolvedValue(reuniao());
    repository.countTakenByCatalogItem.mockResolvedValue(new Map());

    const erro = await createOrder(
      CHURCH,
      { lines: [{ catalogItemId: 'cat-reuniao', quantity: 9 }] },
      COMPRADOR,
    ).catch((e) => e);

    expect(erro.status).toBe(400);
    expect(erro.message).toMatch(/4 de/);
  });

  it('recusa um evento que ja terminou', async () => {
    repository.findCatalogItemById.mockResolvedValue(
      reuniao({ endsAt: new Date('2020-01-01T00:00:00.000Z') }),
    );

    await expect(
      createOrder(CHURCH, { lines: [{ catalogItemId: 'cat-reuniao', quantity: 1 }] }, COMPRADOR),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('ver uma encomenda', () => {
  it('deixa o dono ver a sua', async () => {
    repository.findOrderById.mockResolvedValue(orderRow({ buyerUserId: 'user-1' }));

    const encomenda = await getOrder(CHURCH, 'order-1', { userId: 'user-1' });
    expect(encomenda.id).toBe('order-1');
  });

  it('esconde a encomenda de outra pessoa', async () => {
    repository.findOrderById.mockResolvedValue(orderRow({ buyerUserId: 'user-1' }));

    // 404 e nao 403: um 403 confirmaria que a encomenda existe.
    await expect(getOrder(CHURCH, 'order-1', { userId: 'outro' })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('esconde uma encomenda anonima de quem nao e da tesouraria', async () => {
    repository.findOrderById.mockResolvedValue(orderRow({ buyerUserId: null }));

    await expect(getOrder(CHURCH, 'order-1', { userId: 'user-1' })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('deixa a tesouraria ver qualquer uma, incluindo as anonimas', async () => {
    repository.findOrderById.mockResolvedValue(orderRow({ buyerUserId: null }));

    const encomenda = await getOrder(CHURCH, 'order-1', { role: 'TREASURER' });
    expect(encomenda.id).toBe('order-1');
  });

  it('nao deixa um membro comum passar por tesoureiro', async () => {
    repository.findOrderById.mockResolvedValue(orderRow({ buyerUserId: null }));

    await expect(
      getOrder(CHURCH, 'order-1', { userId: 'user-1', role: 'MEMBER' }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
