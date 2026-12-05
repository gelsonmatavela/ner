/**
 * Documentacao OpenAPI do modulo (so importa schemas -- ver churches.docs.ts).
 */
import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { errorResponses } from '../../http/schemas.js';
import {
  beneficiaryBalanceSchema,
  beneficiaryParamSchema,
  beneficiarySchema,
  catalogItemListSchema,
  catalogItemSchema,
  churchScopedParamSchema,
  confirmPaymentSchema,
  createBeneficiarySchema,
  createCatalogItemSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  orderListSchema,
  orderParamSchema,
  orderSchema,
  revenueSummarySchema,
} from './revenue.schemas.js';

const TAGS = ['Receitas'];

export const revenuePaths: ZodOpenApiPathsObject = {
  '/v1/churches/{churchId}/beneficiaries': {
    get: {
      summary: 'Listar beneficiarios',
      description:
        'Quem pode receber dinheiro desta igreja: a propria igreja, cantores, ministerios, parceiros.',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      responses: {
        200: {
          description: 'Beneficiarios',
          content: { 'application/json': { schema: z.array(beneficiarySchema) } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
    post: {
      summary: 'Criar beneficiario',
      description: 'Regista um cantor ou parceiro que passa a poder receber parte das vendas.',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: createBeneficiarySchema } },
      },
      responses: {
        201: {
          description: 'Beneficiario criado',
          content: { 'application/json': { schema: beneficiarySchema } },
        },
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/beneficiaries/{beneficiaryId}/balance': {
    get: {
      summary: 'Saldo de um beneficiario',
      description:
        'Creditado menos liquidado. O saldo nao e um campo guardado: e sempre somado da razao, para nao haver duas versoes da verdade.',
      tags: TAGS,
      requestParams: { path: beneficiaryParamSchema },
      responses: {
        200: {
          description: 'Saldo',
          content: { 'application/json': { schema: beneficiaryBalanceSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/catalog': {
    get: {
      summary: 'Listar o catalogo',
      description:
        'Tudo o que a igreja oferece: artigos, musica, bilhetes, cursos. Os gratuitos tem priceCents a zero.',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      responses: {
        200: {
          description: 'Catalogo',
          content: { 'application/json': { schema: catalogItemListSchema } },
        },
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
    post: {
      summary: 'Criar artigo de catalogo',
      description: [
        'Define o que se oferece e, se for caso disso, como se reparte o dinheiro.',
        '',
        'As partes vao em pontos base (70% = 7000) e tem de somar 10 000. Sem partes,',
        'a receita vai toda para a igreja.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: createCatalogItemSchema } },
      },
      responses: {
        201: {
          description: 'Artigo criado',
          content: { 'application/json': { schema: catalogItemSchema } },
        },
        400: errorResponses[400],
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/orders': {
    get: {
      summary: 'Listar entradas de dinheiro',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema, query: listOrdersQuerySchema },
      responses: {
        200: {
          description: 'Encomendas',
          content: { 'application/json': { schema: orderListSchema } },
        },
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
    post: {
      summary: 'Criar entrada de dinheiro',
      description: [
        'Serve para tudo: dizimo, oferta, campanha, compra de artigo, compra de',
        'musica, bilhete de culto especial ou inscricao num encontro gratuito.',
        '',
        'O preco vem sempre do catalogo -- quem faz o pedido diz o que quer e',
        'quantos, nunca quanto custa. A divisao entre beneficiarios e calculada e',
        'congelada aqui.',
        '',
        'Total a zero (culto aberto, palestra gratuita) nao gera pagamento: a',
        'encomenda nasce confirmada e fica so o registo da inscricao.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: createOrderSchema } },
      },
      responses: {
        201: {
          description: 'Encomenda criada (com pagamento pendente, se for paga)',
          content: { 'application/json': { schema: orderSchema } },
        },
        404: errorResponses[404],
        409: errorResponses[409],
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/orders/{orderId}': {
    get: {
      summary: 'Ver uma entrada de dinheiro',
      tags: TAGS,
      requestParams: { path: orderParamSchema },
      responses: {
        200: {
          description: 'Encomenda',
          content: { 'application/json': { schema: orderSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/orders/{orderId}/confirm': {
    post: {
      summary: 'Confirmar o pagamento',
      description: [
        'Marca o pagamento como pago e credita cada beneficiario.',
        '',
        'E IDEMPOTENTE: repetir a chamada com o mesmo `providerRef` devolve o',
        'mesmo resultado sem creditar nada outra vez -- e o que acontece quando o',
        'webhook do provedor repete. Com um `providerRef` diferente numa',
        'encomenda ja paga, responde 409.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: orderParamSchema },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: confirmPaymentSchema } },
      },
      responses: {
        200: {
          description: 'Encomenda confirmada',
          content: { 'application/json': { schema: orderSchema } },
        },
        400: errorResponses[400],
        404: errorResponses[404],
        409: errorResponses[409],
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/revenue/summary': {
    get: {
      summary: 'As contas a vista',
      description: 'Quanto entrou por fonte e quanto foi creditado a cada beneficiario.',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      responses: {
        200: {
          description: 'Resumo',
          content: { 'application/json': { schema: revenueSummarySchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },
};
