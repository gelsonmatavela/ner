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
