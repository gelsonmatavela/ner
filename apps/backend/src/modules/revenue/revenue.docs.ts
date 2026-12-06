/**
 * Documentacao OpenAPI do modulo (so importa schemas -- ver churches.docs.ts).
 */
import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { errorResponses, paginationQuerySchema } from '../../http/schemas.js';
import {
  beneficiaryBalanceSchema,
  beneficiaryParamSchema,
  beneficiarySchema,
  catalogItemListSchema,
  catalogItemParamSchema,
  catalogItemSchema,
  checkoutSchema,
  churchScopedParamSchema,
  confirmPaymentSchema,
  createBeneficiarySchema,
  createCatalogItemSchema,
  createOrderSchema,
  createPayoutSchema,
  gatewayHealthSchema,
  listOrdersQuerySchema,
  listPayoutsQuerySchema,
  orderListSchema,
  orderParamSchema,
  orderSchema,
  orderSummarySchema,
  paymentStateSchema,
  payoutListSchema,
  payoutParamSchema,
  payoutSchema,
  revenueSummarySchema,
  startCheckoutSchema,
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

  '/v1/churches/{churchId}/catalog/{slug}': {
    get: {
      summary: 'Detalhe de um artigo',
      description: [
        'A pagina de detalhe de um artigo, bilhete, curso ou conteudo.',
        '',
        '`churchId` aceita o **slug** da igreja (`ner`) ou o id. O site publico',
        'usa o slug.',
        '',
        'O campo `availability` diz o que ainda da para levar:',
        '- `STOCK`  -> `remaining` sao unidades fisicas em armazem',
        '- `SEATS`  -> `remaining` sao lugares por ocupar (lotacao menos',
        '  inscricoes, incluindo as que estao a ser pagas neste momento)',
        '- `UNLIMITED` -> sem limite (musica, curso online)',
        '',
        'Publico: ninguem precisa de conta para ver o que ha e quanto custa.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: catalogItemParamSchema },
      responses: {
        200: {
          description: 'Artigo',
          content: { 'application/json': { schema: catalogItemSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/orders/{orderId}/summary': {
    get: {
      summary: 'Resumo de uma encomenda (publico)',
      description: [
        'O essencial de uma encomenda, acessivel por quem tiver o id.',
        '',
        'Existe por causa das doacoes ANONIMAS: quem doa sem conta nao e dono',
        'de nada, logo `GET /orders/{orderId}` responde-lhe 404 -- e mesmo',
        'assim precisa de ver quanto vai pagar e se o pagamento passou.',
        '',
        'Nao devolve nada que identifique quem contribuiu: nem nome, nem',
        'telefone, nem nota, nem a divisao por beneficiario. Para isso use',
        '`GET /orders/{orderId}`, que exige ser dono ou tesoureiro.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: orderParamSchema },
      responses: {
        200: {
          description: 'Resumo',
          content: { 'application/json': { schema: orderSummarySchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/me/orders': {
    get: {
      summary: 'As minhas encomendas',
      description: [
        'O que esta pessoa comprou, doou ou em que se inscreveu, em todas as',
        'igrejas.',
        '',
        'Nunca inclui doacoes ANONIMAS: essas nao tem dono, por construcao.',
        'Quem doou sem sessao aberta nao as consegue recuperar aqui -- e isso',
        'que as torna anonimas.',
      ].join('\n'),
      tags: TAGS,
      security: [{ bearerAuth: [] }],
      requestParams: { query: paginationQuerySchema },
      responses: {
        200: {
          description: 'Encomendas',
          content: { 'application/json': { schema: orderListSchema } },
        },
        401: errorResponses[401],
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

  // ------------------------------------------------------------- pagamentos

  '/v1/churches/{churchId}/orders/{orderId}/checkout': {
    post: {
      summary: 'Pagar pela gateway (NetShop)',
      description: [
        'Cria a cobranca no NetShop e devolve o que o cliente tem de fazer a seguir.',
        '',
        '- **Carteiras moveis** (M-Pesa, e-Mola, mKesh): o cliente recebe o pedido',
        '  no telemovel e marca o PIN. Normalmente responde `pending`; consulte',
        '  depois `GET .../payment` de 5 em 5 segundos.',
        '- **Cartao**: devolve `checkoutUrl` -- redireccione o comprador para la.',
        '',
        'Repetir a chamada enquanto a mesma tentativa esta em curso reaproveita a',
        'cobranca (idempotencia). Depois de uma falha, cria uma tentativa nova.',
        '',
        'ATENCAO: a API do NetShop e 100% LIVE. Nao ha ambiente de testes -- cada',
        'chamada a este endpoint com credenciais reais move dinheiro real.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: orderParamSchema },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: startCheckoutSchema } },
      },
      responses: {
        200: {
          description: 'Cobranca criada',
          content: { 'application/json': { schema: checkoutSchema } },
        },
        400: errorResponses[400],
        404: errorResponses[404],
        409: errorResponses[409],
        422: errorResponses[422],
        429: errorResponses[429],
        500: errorResponses[500],
        502: errorResponses[502],
      },
    },
  },

  '/v1/churches/{churchId}/orders/{orderId}/payment': {
    get: {
      summary: 'Estado do pagamento',
      description: [
        'Consulta a gateway e reconcilia o estado local. E a FONTE DE VERDADE:',
        'se o webhook se perder, e por aqui que o pagamento acaba por ser',
        'liquidado.',
        '',
        'Pode ser chamado em ciclo (5 a 10 segundos) enquanto o estado for',
        '`PENDING`. Quando o pagamento ja esta num estado terminal responde do',
        'registo local, sem ir a gateway.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: orderParamSchema },
      responses: {
        200: {
          description: 'Estado actual',
          content: { 'application/json': { schema: paymentStateSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
        502: errorResponses[502],
      },
    },
  },

  // ---------------------------------------------------------------- payouts

  '/v1/churches/{churchId}/payouts': {
    get: {
      summary: 'Listar liquidacoes',
      description: 'O que ja foi pago a cada beneficiario, e o que falhou.',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema, query: listPayoutsQuerySchema },
      responses: {
        200: {
          description: 'Liquidacoes',
          content: { 'application/json': { schema: payoutListSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
    post: {
      summary: 'Liquidar o saldo de um beneficiario',
      description: [
        'Envia dinheiro da carteira NetShop da igreja para o M-Pesa ou e-Mola do',
        'beneficiario -- a parte do cantor nas vendas do album, por exemplo.',
        '',
        'O saldo e somado da razao no momento do pedido; liquidar mais do que',
        'entrou e recusado com 400. Omitir `amountCents` liquida o saldo todo.',
        '',
        'Quando a gateway confirma, a razao recebe um DEBITO -- uma unica vez,',
        'garantido pelo esquema.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: createPayoutSchema } },
      },
      responses: {
        201: {
          description: 'Liquidacao criada',
          content: { 'application/json': { schema: payoutSchema } },
        },
        400: errorResponses[400],
        404: errorResponses[404],
        409: errorResponses[409],
        422: errorResponses[422],
        429: errorResponses[429],
        500: errorResponses[500],
        502: errorResponses[502],
      },
    },
  },

  '/v1/churches/{churchId}/payouts/{payoutId}': {
    get: {
      summary: 'Estado de uma liquidacao',
      description:
        'Reconcilia contra a gateway quando ainda esta pendente. Payouts presos ha mais de 5 minutos disparam a reconciliacao do lado do NetShop.',
      tags: TAGS,
      requestParams: { path: payoutParamSchema },
      responses: {
        200: {
          description: 'Liquidacao',
          content: { 'application/json': { schema: payoutSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
        502: errorResponses[502],
      },
    },
  },

  // ---------------------------------------------------------------- gateway

  '/v1/webhooks/netshop': {
    post: {
      summary: 'Webhook do NetShop',
      description: [
        'Chamado pela gateway. Nao e para ser chamado por aplicacoes.',
        '',
        'Autenticado pelo header `X-NetShop-Signature` (HMAC-SHA256 sobre o corpo',
        'cru, com o `NETSHOP_WEBHOOK_SECRET`). Assinatura invalida -> 401.',
        '',
        'Eventos tratados: `charge.paid`, `charge.failed`, `charge.pending`,',
        '`payout.completed`, `payout.failed`. Os restantes sao aceites e',
        'ignorados com 200, para o NetShop nao repetir durante 72 horas.',
      ].join('\n'),
      tags: TAGS,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: z.object({}).loose() } },
      },
      responses: {
        200: {
          description: 'Evento recebido',
          content: {
            'application/json': {
              schema: z.object({
                received: z.boolean(),
                handled: z.boolean().optional(),
                event: z.string().nullable().optional(),
              }),
            },
          },
        },
        401: errorResponses[401],
        400: errorResponses[400],
      },
    },
  },

  '/v1/integrations/netshop/health': {
    get: {
      summary: 'Estado da ligacao ao NetShop',
      description: [
        'Confirma credenciais e Base URL antes de abrir os pagamentos ao publico.',
        '',
        '`canonicalHost: false` significa que a `NETSHOP_BASE_URL` configurada',
        'neste backend esta errada -- a unica correcta e',
        '`https://www.netshop.co.mz/api/v1`.',
      ].join('\n'),
      tags: TAGS,
      responses: {
        200: {
          description: 'Estado da gateway',
          content: { 'application/json': { schema: gatewayHealthSchema } },
        },
        500: errorResponses[500],
      },
    },
  },
};
