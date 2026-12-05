import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from './errors.js';
import {
  createCharge,
  createPayout,
  fromGatewayAmount,
  getCharge,
  idempotencyKey,
  MIN_AMOUNT_MT,
  netshopConfigured,
  toGatewayAmount,
  toNetShopMethod,
  toNetShopPayoutMethod,
  verifyWebhookSignature,
} from './netshop.js';

/**
 * Testes do cliente da gateway com o `fetch` substituido.
 *
 * Nenhum destes testes toca na rede. A API do NetShop e 100% LIVE -- nao tem
 * ambiente de testes -- por isso uma chamada que escapasse daqui moveria
 * dinheiro a serio.
 */

const SEGREDO = 'segredo-de-webhook-para-testes';

function respostaOk(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function respostaErro(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('configuracao', () => {
  it('reconhece as credenciais do ambiente de teste', () => {
    expect(netshopConfigured()).toBe(true);
  });
});

describe('conversao de valores', () => {
  it('converte centavos para meticais inteiros', () => {
    expect(toGatewayAmount(250_000)).toBe(2500);
    expect(toGatewayAmount(1000)).toBe(10);
    expect(toGatewayAmount(0)).toBe(0);
  });

  it('recusa valores com centavos em vez de os arredondar em silencio', () => {
    // Arredondar faria o cliente pagar um valor diferente do que viu no ecra.
    expect(() => toGatewayAmount(2550)).toThrow(AppError);
    expect(() => toGatewayAmount(1)).toThrow(/meticais inteiros/);
  });

  it('recusa valores negativos e nao-inteiros', () => {
    expect(() => toGatewayAmount(-100)).toThrow(AppError);
    expect(() => toGatewayAmount(10.5)).toThrow(AppError);
  });

  it('faz o caminho inverso para comparar o que a gateway confirmou', () => {
    expect(fromGatewayAmount(2500)).toBe(250_000);
    // Ida e volta nao pode perder nada: e disto que depende a verificacao de
    // valor antes de creditar a razao.
    for (const cents of [1000, 250_000, 999_900]) {
      expect(fromGatewayAmount(toGatewayAmount(cents))).toBe(cents);
    }
  });
});

describe('mapeamento de metodos', () => {
  it('traduz os metodos que a gateway processa', () => {
    expect(toNetShopMethod('MPESA')).toBe('mpesa');
    expect(toNetShopMethod('EMOLA')).toBe('emola');
    expect(toNetShopMethod('MKESH')).toBe('mkesh');
    expect(toNetShopMethod('CARD')).toBe('card');
  });

  it('recusa os metodos manuais', () => {
    expect(toNetShopMethod('CASH')).toBeNull();
    expect(toNetShopMethod('BANK_TRANSFER')).toBeNull();
  });

  it('so aceita M-Pesa e e-Mola nas liquidacoes B2C', () => {
    expect(toNetShopPayoutMethod('MPESA')).toBe('mpesa');
    expect(toNetShopPayoutMethod('EMOLA')).toBe('emola');
    // mKesh e cartao nao suportam B2C (seccao 7 da documentacao).
    expect(toNetShopPayoutMethod('MKESH')).toBeNull();
    expect(toNetShopPayoutMethod('CARD')).toBeNull();
  });
});

describe('idempotencia', () => {
  it('gera a mesma chave para a mesma tentativa', () => {
    expect(idempotencyKey('pay-1', 1)).toBe(idempotencyKey('pay-1', 1));
  });

  it('gera chave nova a cada tentativa', () => {
    // Sem isto, quem erra o PIN fica preso a resposta falhada da primeira vez.
    expect(idempotencyKey('pay-1', 1)).not.toBe(idempotencyKey('pay-1', 2));
  });

  it('tem o formato UUID que a gateway espera', () => {
    expect(idempotencyKey('pay-1', 1)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });
});

describe('criar cobranca', () => {
  it('envia valor, credenciais e idempotencia', async () => {
    fetchMock.mockResolvedValue(
      respostaOk({ id: 'ch_1', status: 'pending', amount: 2500, currency: 'MZN' }),
    );

    await createCharge({
      amountCents: 250_000,
      method: 'mpesa',
      msisdn: '+258841234567',
      reference: 'pay-1',
      idempotencyKey: idempotencyKey('pay-1', 1),
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://www.netshop.co.mz/api/v1/charges');

    const headers = init.headers as Record<string, string>;
    expect(headers['Authorization']).toMatch(/^Bearer ns_/);
    expect(headers['X-Wallet-ID']).toBe('418207');
    expect(headers['Idempotency-Key']).toBe(idempotencyKey('pay-1', 1));

    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      amount: 2500,
      currency: 'MZN',
      method: 'mpesa',
      msisdn: '+258841234567',
      reference: 'pay-1',
    });
  });

  it('omite o telefone no cartao -- o numero nunca passa por nos', async () => {
    fetchMock.mockResolvedValue(
      respostaOk({ id: 'ch_2', status: 'pending', amount: 2500, currency: 'MZN' }),
    );

    await createCharge({
      amountCents: 250_000,
      method: 'card',
      msisdn: '+258841234567',
      reference: 'pay-2',
      idempotencyKey: 'k',
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).not.toHaveProperty('msisdn');
  });

  it('recusa abaixo do minimo antes de gastar uma chamada', async () => {
    await expect(
      createCharge({
        amountCents: 500, // 5 MT, abaixo dos 10 MT do M-Pesa
        method: 'mpesa',
        msisdn: '+258841234567',
        reference: 'pay-3',
        idempotencyKey: 'k',
      }),
    ).rejects.toThrow(new RegExp(`${MIN_AMOUNT_MT.mpesa} MT`));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('exige telefone nas carteiras moveis', async () => {
    await expect(
      createCharge({
        amountCents: 250_000,
        method: 'emola',
        msisdn: null,
        reference: 'pay-4',
        idempotencyKey: 'k',
      }),
    ).rejects.toThrow(/telemovel/);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('traducao de erros', () => {
  it('trata valor abaixo do minimo como erro do pedido, nao da gateway', async () => {
    fetchMock.mockResolvedValue(
      respostaErro(422, { code: 'amount_below_minimum', message: 'Valor abaixo do minimo.' }),
    );

    const erro = await getCharge('ch_x').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(AppError);
    expect((erro as AppError).status).toBe(400);
  });

  it('trata cobranca inexistente como 404', async () => {
    fetchMock.mockResolvedValue(respostaErro(404, { code: 'charge_not_found' }));

    const erro = await getCharge('ch_y').catch((e: unknown) => e);
    expect((erro as AppError).status).toBe(404);
  });

  it('esconde credenciais recusadas atras de um erro interno', async () => {
    // Chave errada e problema NOSSO: quem esta a pagar nao tem culpa nem
    // precisa de ver o detalhe.
    fetchMock.mockResolvedValue(respostaErro(401, { code: 'missing_or_invalid_api_key' }));

    const erro = await getCharge('ch_z').catch((e: unknown) => e);
    expect((erro as AppError).status).toBe(500);
  });

  it('trata falha de rede como erro do provedor (502)', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const erro = await getCharge('ch_w').catch((e: unknown) => e);
    expect((erro as AppError).status).toBe(502);
  });

  it('avisa a consultar o estado quando a gateway nao responde a tempo', async () => {
    const abortError = new Error('aborted');
    abortError.name = 'AbortError';
    fetchMock.mockRejectedValue(abortError);

    // O pagador pode ter sido debitado: nunca tratar como falha definitiva.
    await expect(getCharge('ch_t')).rejects.toThrow(/Consulte o estado/);
  });
});

describe('payouts', () => {
  it('envia o destino e a referencia', async () => {
    fetchMock.mockResolvedValue(
      respostaOk({ id: 'po_1', status: 'completed', amount: 1500, currency: 'MZN' }),
    );

    await createPayout({
      amountCents: 150_000,
      method: 'mpesa',
      msisdn: '+258861234567',
      reference: 'payout-1',
      idempotencyKey: 'k',
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({
      amount: 1500,
      method: 'mpesa',
      msisdn: '+258861234567',
      reference: 'payout-1',
    });
  });
});

describe('assinatura do webhook', () => {
  const corpo = Buffer.from(JSON.stringify({ event: 'charge.paid', data: { id: 'ch_1' } }));

  it('aceita a assinatura em hexadecimal', () => {
    const assinatura = createHmac('sha256', SEGREDO).update(corpo).digest('hex');
    expect(verifyWebhookSignature(corpo, assinatura)).toBe(true);
  });

  it('aceita a assinatura em base64', () => {
    const assinatura = createHmac('sha256', SEGREDO).update(corpo).digest('base64');
    expect(verifyWebhookSignature(corpo, assinatura)).toBe(true);
  });

  it('tolera o prefixo sha256=', () => {
    const assinatura = createHmac('sha256', SEGREDO).update(corpo).digest('hex');
    expect(verifyWebhookSignature(corpo, `sha256=${assinatura}`)).toBe(true);
  });

  it('recusa assinatura errada', () => {
    expect(verifyWebhookSignature(corpo, 'a'.repeat(64))).toBe(false);
  });

  it('recusa quando falta a assinatura', () => {
    expect(verifyWebhookSignature(corpo, undefined)).toBe(false);
  });

  it('recusa o mesmo conteudo com um byte trocado', () => {
    const assinatura = createHmac('sha256', SEGREDO).update(corpo).digest('hex');
    const adulterado = Buffer.from(
      JSON.stringify({ event: 'charge.paid', data: { id: 'ch_2' } }),
    );
    expect(verifyWebhookSignature(adulterado, assinatura)).toBe(false);
  });
});
