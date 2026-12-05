import { createHmac } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

const app = createApp();

describe('infra-estrutura HTTP', () => {
  it('responde ao liveness sem tocar na base de dados', async () => {
    const response = await request(app).get('/health/live');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('propaga o X-Request-Id recebido', async () => {
    const response = await request(app).get('/health/live').set('X-Request-Id', 'pedido-123');

    expect(response.headers['x-request-id']).toBe('pedido-123');
  });

  it('responde a rota desconhecida no formato unico de erro', async () => {
    const response = await request(app).get('/nao-existe');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      error: { code: 'NOT_FOUND', message: expect.stringContaining('/nao-existe') },
    });
    expect(response.body.error.requestId).toEqual(expect.any(String));
  });

  it('rejeita JSON mal formado com 400', async () => {
    const response = await request(app)
      .post('/v1/churches')
      .set('Content-Type', 'application/json')
      .send('{"name": ');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });

  it('devolve 422 com a lista de campos invalidos', async () => {
    const response = await request(app)
      .post('/v1/churches')
      .send({ name: 'x', slug: 'Slug Invalido' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'body.slug' })]),
    );
  });

  it('valida a query de paginacao', async () => {
    const response = await request(app).get('/v1/churches?pageSize=500');

    expect(response.status).toBe(422);
    expect(response.body.error.details[0].path).toBe('query.pageSize');
  });

  it('publica o OpenAPI em /docs/openapi.json', async () => {
    const response = await request(app).get('/docs/openapi.json');

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.1.0');
    expect(Object.keys(response.body.paths)).toContain('/v1/churches');
  });
});

/**
 * O corpo cru do webhook e a unica coisa que os testes unitarios nao conseguem
 * provar: depende da ORDEM dos middlewares em createApp(). Se alguem montar o
 * express.json antes do express.raw, a assinatura deixa de fechar e todos os
 * pagamentos pela gateway param de ser liquidados -- em silencio.
 */
describe('webhook do NetShop', () => {
  const SEGREDO = 'segredo-de-webhook-para-testes';

  // Chaves que forcam uma ordem de serializacao diferente da que o JSON.parse
  // devolveria, para apanhar um corpo reserializado em vez do original.
  const corpo = JSON.stringify({ zulu: 1, event: 'subscription.renewed', alfa: 2 });
  const assinatura = createHmac('sha256', SEGREDO).update(Buffer.from(corpo)).digest('hex');

  function enviar(payload: string, signature?: string) {
    const pedido = request(app)
      .post('/v1/webhooks/netshop')
      .set('Content-Type', 'application/json');
    if (signature) pedido.set('X-NetShop-Signature', signature);
    return pedido.send(payload);
  }

  it('aceita uma assinatura valida calculada sobre os bytes originais', async () => {
    const response = await enviar(corpo, assinatura);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ received: true });
  });

  it('recusa com 401 uma assinatura invalida', async () => {
    const response = await enviar(corpo, 'f'.repeat(64));

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('recusa com 401 quando nao vem assinatura nenhuma', async () => {
    const response = await enviar(corpo);

    expect(response.status).toBe(401);
  });

  it('aceita com 200 um evento que nao sabemos tratar', async () => {
    // Um 5xx faria o NetShop repetir o evento durante 72 horas.
    const response = await enviar(corpo, assinatura);

    expect(response.status).toBe(200);
    expect(response.body.handled).toBe(false);
  });

  it('nao e afectado pelo rate limit global das rotas normais', async () => {
    const respostas = await Promise.all(
      Array.from({ length: 5 }, () => enviar(corpo, assinatura)),
    );

    expect(respostas.every((r) => r.status === 200)).toBe(true);
  });

  it('recusa um corpo que nem JSON e', async () => {
    const lixo = 'isto-nao-e-json';
    const assinaturaLixo = createHmac('sha256', SEGREDO).update(Buffer.from(lixo)).digest('hex');

    const response = await enviar(lixo, assinaturaLixo);

    expect(response.status).toBe(400);
  });

  it('nao deixa o corpo cru afectar as outras rotas', async () => {
    // O express.raw e montado so em /v1/webhooks/netshop. Se escapasse, o
    // resto da API deixaria de receber JSON parseado e esta rota responderia
    // 422 a queixar-se de tudo, em vez de validar os campos que recebeu.
    const response = await request(app)
      .post('/v1/churches')
      .send({ name: 'Igreja Valida', slug: 'Slug Invalido' });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toEqual([
      expect.objectContaining({ path: 'body.slug' }),
    ]);
  });
});
