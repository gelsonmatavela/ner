import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../lib/errors.js';
import type * as NetShopModule from '../../lib/netshop.js';

/**
 * Testes da ponte para o NetShop, com a gateway e o repositorio substituidos.
 *
 * O que estes testes existem para provar:
 *   1. uma cobranca paga credita a razao -- UMA vez, por mais vezes que o
 *      webhook e o polling cheguem;
 *   2. um valor confirmado diferente do pedido NAO credita nada;
 *   3. uma falha deixa a encomenda recuperavel em vez de a matar;
 *   4. ninguem liquida mais do que o saldo que existe na razao.
 */

const gateway = vi.hoisted(() => ({
  createCharge: vi.fn(),
  getCharge: vi.fn(),
  createPayout: vi.fn(),
  getPayout: vi.fn(),
  netshopConfigured: vi.fn(() => true),
  ping: vi.fn(),
}));

const repository = vi.hoisted(() => ({
  findBeneficiaryById: vi.fn(),
  findOrderById: vi.fn(),
  findPaymentByOrderId: vi.fn(),
  findPaymentForWebhook: vi.fn(),
  findPayoutById: vi.fn(),
  findPayoutForWebhook: vi.fn(),
  findPayouts: vi.fn(),
  sumLedger: vi.fn(),
  updatePayment: vi.fn(),
  transaction: vi.fn(),
}));

/** Substituto do cliente Prisma dentro da transaccao. */
const tx = vi.hoisted(() => ({
  payment: { updateMany: vi.fn() },
  order: { update: vi.fn() },
  catalogItem: { updateMany: vi.fn() },
  ledgerEntry: { createMany: vi.fn() },
  payout: { updateMany: vi.fn(), create: vi.fn() },
}));

vi.mock('./revenue.repository.js', () => ({ revenueRepository: repository }));

// So as chamadas a rede sao substituidas: a conversao de valores, o
// mapeamento de metodos e a verificacao da assinatura sao os verdadeiros.
vi.mock('../../lib/netshop.js', async (importOriginal) => {
  const original = await importOriginal<typeof NetShopModule>();
  return { ...original, ...gateway };
});

const { handleWebhook, refreshPaymentStatus, requestPayout, startCheckout } = await import(
  './revenue.gateway.js'
);

const CHURCH = 'church-1';
const SEGREDO = 'segredo-de-webhook-para-testes';

function pagamento(overrides: Record<string, unknown> = {}) {
  return {
    id: 'pay-1',
    churchId: CHURCH,
    orderId: 'order-1',
    method: 'MPESA',
    status: 'PENDING',
    amountCents: 250_000,
    currency: 'MZN',
    payerPhone: '+258841234567',
    providerRef: null,
    providerPayload: null,
    provider: null,
    providerChargeId: null,
    checkoutUrl: null,
    attemptCount: 0,
    paidAt: null,
    failureReason: null,
    ...overrides,
  };
}

function encomenda(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    churchId: CHURCH,
    reference: 'ORD-2026-ABC123',
    source: 'DIGITAL',
    status: 'PENDING',
    totalCents: 250_000,
    buyerPhone: '+258841234567',
    items: [
      {
        id: 'item-1',
        description: 'Album NER',
        quantity: 1,
        catalogItemId: 'cat-1',
        splits: [
          { id: 'split-1', beneficiaryId: 'ben-cantor', amountCents: 175_000 },
          { id: 'split-2', beneficiaryId: 'ben-igreja', amountCents: 75_000 },
        ],
      },
    ],
    payment: pagamento(),
    ...overrides,
  };
}

/** Cobranca tal como o NetShop a devolve. 250 000 centavos = 2500 MT. */
function cobranca(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ch_NSABC123',
    status: 'paid',
    amount: 2500,
    currency: 'MZN',
    method: 'mpesa',
    reference: 'pay-1',
    provider: { transactionID: 'DFR5KMP1B65', responseCode: 'INS-0' },
    processed_at: '2026-12-05T14:03:22.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();

  repository.transaction.mockImplementation((handler: (t: unknown) => unknown) => handler(tx));
  repository.updatePayment.mockResolvedValue(undefined);
  repository.findOrderById.mockResolvedValue(encomenda());
  repository.findPaymentByOrderId.mockResolvedValue(pagamento());

  // Por defeito, esta chamada e a que apanha a transicao.
  tx.payment.updateMany.mockResolvedValue({ count: 1 });
  tx.order.update.mockResolvedValue({});
  tx.catalogItem.updateMany.mockResolvedValue({ count: 1 });
  tx.ledgerEntry.createMany.mockResolvedValue({ count: 2 });
  tx.payout.updateMany.mockResolvedValue({ count: 1 });
});

// ---------------------------------------------------------------- checkout

describe('iniciar o pagamento', () => {
  it('cobra o valor da encomenda, nunca um valor enviado pelo cliente', async () => {
    gateway.createCharge.mockResolvedValue(cobranca({ status: 'pending' }));

    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(gateway.createCharge).toHaveBeenCalledWith(
      expect.objectContaining({ amountCents: 250_000, method: 'mpesa', reference: 'pay-1' }),
    );
  });

  it('normaliza o telefone antes de o enviar', async () => {
    gateway.createCharge.mockResolvedValue(cobranca({ status: 'pending' }));

    await startCheckout(CHURCH, 'order-1', { method: 'MPESA', payerPhone: '84 123 4567' });

    expect(gateway.createCharge).toHaveBeenCalledWith(
      expect.objectContaining({ msisdn: '+258841234567' }),
    );
  });

  it('recusa um telefone que nao e mocambicano', async () => {
    await expect(
      startCheckout(CHURCH, 'order-1', { method: 'MPESA', payerPhone: '12345' }),
    ).rejects.toThrow(/invalido/);

    expect(gateway.createCharge).not.toHaveBeenCalled();
  });

  it('usa chave de idempotencia nova a cada tentativa', async () => {
    gateway.createCharge.mockResolvedValue(cobranca({ status: 'failed' }));
    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });
    const primeira = gateway.createCharge.mock.calls[0]?.[0] as { idempotencyKey: string };

    // Segunda tentativa: o pagamento ja tem uma falhada no historico.
    repository.findOrderById.mockResolvedValue(
      encomenda({ payment: pagamento({ status: 'FAILED', attemptCount: 1 }) }),
    );
    gateway.createCharge.mockResolvedValue(cobranca({ status: 'pending' }));
    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });
    const segunda = gateway.createCharge.mock.calls[1]?.[0] as { idempotencyKey: string };

    expect(segunda.idempotencyKey).not.toBe(primeira.idempotencyKey);
  });

  it('devolve o checkoutUrl do cartao', async () => {
    gateway.createCharge.mockResolvedValue(
      cobranca({
        status: 'pending',
        method: 'card',
        checkout: { type: 'hosted_url', hosted_url: 'https://netshop.co.mz/pay/card/PL-1' },
      }),
    );

    const resultado = await startCheckout(CHURCH, 'order-1', { method: 'CARD' });
    expect(resultado.checkoutUrl).toBe('https://netshop.co.mz/pay/card/PL-1');
  });

  it('recusa uma encomenda ja paga', async () => {
    repository.findOrderById.mockResolvedValue(
      encomenda({ payment: pagamento({ status: 'PAID' }) }),
    );

    await expect(startCheckout(CHURCH, 'order-1', { method: 'MPESA' })).rejects.toThrow(/ja foi paga/);
    expect(gateway.createCharge).not.toHaveBeenCalled();
  });

  it('recusa uma encomenda gratuita', async () => {
    repository.findOrderById.mockResolvedValue(encomenda({ totalCents: 0, payment: null }));

    await expect(startCheckout(CHURCH, 'order-1', { method: 'MPESA' })).rejects.toThrow(/gratuita/);
  });
});

// -------------------------------------------------------------- liquidacao

describe('liquidacao de uma cobranca paga', () => {
  it('credita a razao e confirma a encomenda', async () => {
    gateway.createCharge.mockResolvedValue(cobranca());

    const resultado = await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(resultado.settled).toBe(true);
    expect(tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'CONFIRMED' }) }),
    );

    const creditos = tx.ledgerEntry.createMany.mock.calls[0]?.[0] as {
      data: { amountCents: number; orderItemSplitId: string }[];
      skipDuplicates: boolean;
    };
    expect(creditos.data).toHaveLength(2);
    expect(creditos.data.map((linha) => linha.amountCents)).toEqual([175_000, 75_000]);
    // As parcelas creditadas somam exactamente o total da encomenda.
    expect(creditos.data.reduce((soma, linha) => soma + linha.amountCents, 0)).toBe(250_000);
  });

  it('guarda o codigo da transaccao como referencia do provedor', async () => {
    gateway.createCharge.mockResolvedValue(cobranca());
    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'PAID', providerRef: 'DFR5KMP1B65' }),
      }),
    );
  });

  it('baixa o stock so quando o dinheiro entra', async () => {
    gateway.createCharge.mockResolvedValue(cobranca());
    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(tx.catalogItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { stock: { decrement: 1 } } }),
    );
  });

  it('nao credita outra vez quando o webhook repete', async () => {
    // Outra chamada ja apanhou a transicao: updateMany nao afecta nenhuma linha.
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    repository.findPaymentForWebhook.mockResolvedValue(pagamento());

    const corpo = Buffer.from(JSON.stringify({ event: 'charge.paid', data: cobranca() }));
    await handleWebhook(corpo, assinar(corpo));

    expect(tx.ledgerEntry.createMany).not.toHaveBeenCalled();
    expect(tx.order.update).not.toHaveBeenCalled();
  });
});

describe('valor que nao bate certo', () => {
  it('nao credita nada quando a gateway confirma outro valor', async () => {
    // 2000 MT confirmados contra 2500 MT pedidos.
    gateway.createCharge.mockResolvedValue(cobranca({ amount: 2000 }));

    const resultado = await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(resultado.settled).toBe(false);
    expect(tx.ledgerEntry.createMany).not.toHaveBeenCalled();
    expect(tx.order.update).not.toHaveBeenCalled();
    expect(resultado.message).toMatch(/nao confere/);
  });

  it('deixa rasto do desvio para a tesouraria verificar', async () => {
    gateway.createCharge.mockResolvedValue(cobranca({ amount: 2000 }));
    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(repository.updatePayment).toHaveBeenCalledWith(
      'pay-1',
      expect.objectContaining({ failureReason: expect.stringContaining('200000') }),
    );
  });
});

describe('cobranca falhada', () => {
  it('marca o pagamento como falhado com a razao da gateway', async () => {
    gateway.createCharge.mockResolvedValue(
      cobranca({ status: 'failed', failed_reason: 'Saldo insuficiente do cliente' }),
    );

    const resultado = await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(resultado.failureReason).toBe('Saldo insuficiente do cliente');
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'PENDING' }),
        data: expect.objectContaining({ status: 'FAILED' }),
      }),
    );
  });

  it('nao toca na encomenda -- o cliente ainda pode tentar outro metodo', async () => {
    gateway.createCharge.mockResolvedValue(cobranca({ status: 'failed' }));
    await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(tx.order.update).not.toHaveBeenCalled();
    expect(tx.ledgerEntry.createMany).not.toHaveBeenCalled();
  });
});

describe('cobranca pendente', () => {
  it('guarda o id da cobranca e diz ao cliente o que fazer', async () => {
    gateway.createCharge.mockResolvedValue(cobranca({ status: 'pending' }));

    const resultado = await startCheckout(CHURCH, 'order-1', { method: 'MPESA' });

    expect(resultado.message).toMatch(/PIN/);
    expect(repository.updatePayment).toHaveBeenCalledWith(
      'pay-1',
      expect.objectContaining({ providerChargeId: 'ch_NSABC123' }),
    );
    expect(tx.ledgerEntry.createMany).not.toHaveBeenCalled();
  });
});

// ------------------------------------------------------------- reconciliacao

describe('consulta de estado', () => {
  it('consulta pela referencia quando nunca guardamos o id da cobranca', async () => {
    repository.findPaymentByOrderId.mockResolvedValue(
      pagamento({ provider: 'netshop', providerChargeId: null }),
    );
    gateway.getCharge.mockResolvedValue(cobranca({ status: 'pending' }));

    await refreshPaymentStatus(CHURCH, 'order-1');

    // O id do Payment e a referencia enviada: o estado e recuperavel mesmo que
    // a resposta do POST se tenha perdido.
    expect(gateway.getCharge).toHaveBeenCalledWith('pay-1');
  });

  it('nao vai a gateway quando o pagamento ja esta pago', async () => {
    repository.findPaymentByOrderId.mockResolvedValue(
      pagamento({ status: 'PAID', paidAt: new Date('2026-12-05T14:03:22.000Z') }),
    );

    const estado = await refreshPaymentStatus(CHURCH, 'order-1');

    expect(gateway.getCharge).not.toHaveBeenCalled();
    expect(estado.status).toBe('PAID');
  });

  it('liquida pelo polling quando o webhook se perde', async () => {
    repository.findPaymentByOrderId.mockResolvedValue(pagamento({ provider: 'netshop' }));
    gateway.getCharge.mockResolvedValue(cobranca());

    await refreshPaymentStatus(CHURCH, 'order-1');

    expect(tx.ledgerEntry.createMany).toHaveBeenCalled();
  });
});

// ------------------------------------------------------------------ webhook

function assinar(corpo: Buffer): string {
  return createHmac('sha256', SEGREDO).update(corpo).digest('hex');
}

describe('webhook', () => {
  it('recusa um corpo sem assinatura valida', async () => {
    const corpo = Buffer.from(JSON.stringify({ event: 'charge.paid', data: cobranca() }));

    const erro = await handleWebhook(corpo, 'a'.repeat(64)).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(AppError);
    expect((erro as AppError).status).toBe(401);
    expect(repository.findPaymentForWebhook).not.toHaveBeenCalled();
  });

  it('encontra o pagamento pela referencia e liquida', async () => {
    repository.findPaymentForWebhook.mockResolvedValue(pagamento());
    const corpo = Buffer.from(JSON.stringify({ event: 'charge.paid', data: cobranca() }));

    const resultado = await handleWebhook(corpo, assinar(corpo));

    expect(resultado).toEqual({ handled: true, event: 'charge.paid' });
    expect(repository.findPaymentForWebhook).toHaveBeenCalledWith({
      paymentId: 'pay-1',
      chargeId: 'ch_NSABC123',
    });
    expect(tx.ledgerEntry.createMany).toHaveBeenCalled();
  });

  it('aceita sem tratar um evento que nao nos diz respeito', async () => {
    const corpo = Buffer.from(JSON.stringify({ event: 'subscription.renewed', data: {} }));

    const resultado = await handleWebhook(corpo, assinar(corpo));

    expect(resultado.handled).toBe(false);
    expect(repository.findPaymentForWebhook).not.toHaveBeenCalled();
  });

  it('aceita sem tratar uma cobranca que nao conhecemos', async () => {
    repository.findPaymentForWebhook.mockResolvedValue(null);
    const corpo = Buffer.from(JSON.stringify({ event: 'charge.paid', data: cobranca() }));

    const resultado = await handleWebhook(corpo, assinar(corpo));
    expect(resultado.handled).toBe(false);
  });
});

// ------------------------------------------------------------------ payouts

describe('liquidar o saldo de um beneficiario', () => {
  const cantor = {
    id: 'ben-cantor',
    name: 'Coro NER',
    kind: 'ARTIST',
    payoutPhone: '+258841234567',
    active: true,
    isChurchDefault: false,
  };

  beforeEach(() => {
    repository.findBeneficiaryById.mockResolvedValue(cantor);
    repository.sumLedger.mockResolvedValue({ creditedCents: 175_000, paidOutCents: 0 });
    tx.payout.create.mockResolvedValue({
      id: 'payout-1',
      churchId: CHURCH,
      beneficiaryId: cantor.id,
      reference: 'PAY-2026-ABC123',
      amountCents: 175_000,
      method: 'MPESA',
      status: 'PENDING',
      destination: '+258841234567',
      note: null,
      paidAt: null,
      failureReason: null,
      createdAt: new Date('2026-12-05T15:00:00.000Z'),
      beneficiary: { id: cantor.id, name: cantor.name },
    });
    repository.findPayoutById.mockResolvedValue(null);
  });

  it('liquida o saldo todo quando nao se indica valor', async () => {
    gateway.createPayout.mockResolvedValue({
      id: 'po_1',
      status: 'completed',
      amount: 1750,
      currency: 'MZN',
    });

    await requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' });

    expect(gateway.createPayout).toHaveBeenCalledWith(
      expect.objectContaining({ amountCents: 175_000, msisdn: '+258841234567' }),
    );
  });

  it('recusa liquidar mais do que o saldo -- isso seria criar dinheiro', async () => {
    await expect(
      requestPayout(CHURCH, {
        beneficiaryId: cantor.id,
        amountCents: 200_000,
        method: 'MPESA',
      }),
    ).rejects.toThrow(/maior do que o saldo/);

    expect(gateway.createPayout).not.toHaveBeenCalled();
  });

  it('recusa quando ja nao ha saldo', async () => {
    repository.sumLedger.mockResolvedValue({ creditedCents: 175_000, paidOutCents: 175_000 });

    await expect(
      requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' }),
    ).rejects.toThrow(/saldo a liquidar/);
  });

  it('recusa sem numero de destino', async () => {
    repository.findBeneficiaryById.mockResolvedValue({ ...cantor, payoutPhone: null });

    await expect(
      requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' }),
    ).rejects.toThrow(/numero para onde liquidar/);
  });

  it('debita a razao quando a gateway confirma', async () => {
    gateway.createPayout.mockResolvedValue({
      id: 'po_1',
      status: 'completed',
      amount: 1750,
      currency: 'MZN',
    });

    await requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' });

    const debitos = tx.ledgerEntry.createMany.mock.calls[0]?.[0] as {
      data: { direction: string; amountCents: number; payoutId: string }[];
    };
    expect(debitos.data).toEqual([
      expect.objectContaining({ direction: 'DEBIT', amountCents: 175_000, payoutId: 'payout-1' }),
    ]);
  });

  it('nao debita enquanto a gateway nao confirmar', async () => {
    gateway.createPayout.mockResolvedValue({
      id: 'po_1',
      status: 'pending',
      amount: 1750,
      currency: 'MZN',
    });

    await requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' });
    expect(tx.ledgerEntry.createMany).not.toHaveBeenCalled();
  });

  it('fecha como falhada quando a gateway RECUSA o pedido', async () => {
    // 4xx: a gateway recusou, nada saiu da carteira. E seguro fechar.
    gateway.createPayout.mockRejectedValue(
      new AppError('BAD_REQUEST', 'MSISDN invalido.'),
    );

    await expect(
      requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' }),
    ).rejects.toThrow(/MSISDN invalido/);

    expect(tx.payout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FAILED', failureReason: 'MSISDN invalido.' }),
      }),
    );
  });

  it('deixa PENDENTE quando o resultado e desconhecido', async () => {
    // Timeout ou 5xx: o dinheiro PODE ter saido. Marcar falhado aqui convidava
    // alguem a repetir e a pagar duas vezes ao mesmo beneficiario.
    gateway.createPayout.mockRejectedValue(
      new AppError('PROVIDER_ERROR', 'O NetShop nao respondeu a tempo.'),
    );

    await expect(
      requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' }),
    ).rejects.toThrow(/nao respondeu a tempo/);

    const actualizacao = tx.payout.updateMany.mock.calls[0]?.[0] as {
      data: Record<string, unknown>;
    };
    expect(actualizacao.data).not.toHaveProperty('status');
    expect(actualizacao.data['failureReason']).toMatch(/nao respondeu/);
  });

  it('nao marca falhada uma liquidacao que a gateway ja confirmou', async () => {
    // Se a escrita na base de dados rebentar DEPOIS do dinheiro sair, fechar
    // como falhada seria mentir sobre dinheiro que ja foi entregue.
    gateway.createPayout.mockResolvedValue({
      id: 'po_1',
      status: 'completed',
      amount: 1750,
      currency: 'MZN',
    });
    tx.payout.updateMany.mockRejectedValue(new Error('base de dados em baixo'));

    await expect(
      requestPayout(CHURCH, { beneficiaryId: cantor.id, method: 'MPESA' }),
    ).rejects.toThrow(/base de dados/);

    const marcouFalhada = tx.payout.updateMany.mock.calls.some(
      (chamada) => (chamada[0] as { data?: { status?: string } }).data?.status === 'FAILED',
    );
    expect(marcouFalhada).toBe(false);
  });
});
