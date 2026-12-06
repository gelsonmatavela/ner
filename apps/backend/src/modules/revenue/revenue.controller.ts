import type { RequestHandler } from 'express';
import { z } from 'zod';
import { created, ok, route } from '../../http/handler.js';
import { isAppError, unauthenticated } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { paginationQuerySchema } from '../../http/schemas.js';
import {
  beneficiaryParamSchema,
  catalogItemParamSchema,
  churchScopedParamSchema,
  confirmPaymentSchema,
  createBeneficiarySchema,
  createCatalogItemSchema,
  createOrderSchema,
  createPayoutSchema,
  listOrdersQuerySchema,
  listPayoutsQuerySchema,
  orderParamSchema,
  payoutParamSchema,
  REVENUE_SOURCES,
  startCheckoutSchema,
} from './revenue.schemas.js';
import {
  confirmPayment,
  createBeneficiary,
  createCatalogItem,
  createOrder,
  getBeneficiaryBalance,
  getCatalogItem,
  getOrder,
  getOrderSummary,
  getRevenueSummary,
  listBeneficiaries,
  listCatalogItems,
  listMyOrders,
  listOrders,
} from './revenue.service.js';
import {
  gatewayHealth,
  handleWebhook,
  listPayouts,
  refreshPaymentStatus,
  refreshPayoutStatus,
  requestPayout,
  startCheckout,
} from './revenue.gateway.js';

const catalogQuerySchema = paginationQuerySchema.extend({
  source: z.enum(REVENUE_SOURCES).optional(),
  active: z.stringbool().optional(),
});

export const listBeneficiariesController = route(
  { params: churchScopedParamSchema },
  async ({ params }) => ok(await listBeneficiaries(params.churchId)),
);

export const createBeneficiaryController = route(
  { params: churchScopedParamSchema, body: createBeneficiarySchema },
  async ({ params, body }) => created(await createBeneficiary(params.churchId, body)),
);

export const getBeneficiaryBalanceController = route(
  { params: beneficiaryParamSchema },
  async ({ params }) => ok(await getBeneficiaryBalance(params.churchId, params.beneficiaryId)),
);

export const listCatalogController = route(
  { params: churchScopedParamSchema, query: catalogQuerySchema },
  async ({ params, query }) => ok(await listCatalogItems(params.churchId, query)),
);

export const createCatalogItemController = route(
  { params: churchScopedParamSchema, body: createCatalogItemSchema },
  async ({ params, body }) => {
    const item = await createCatalogItem(params.churchId, body);
    return created(item, `/v1/churches/${params.churchId}/catalog/${item.id}`);
  },
);

export const getCatalogItemController = route(
  { params: catalogItemParamSchema },
  async ({ params }) => ok(await getCatalogItem(params.churchId, params.slug)),
);

export const listOrdersController = route(
  { params: churchScopedParamSchema, query: listOrdersQuerySchema },
  async ({ params, query }) => ok(await listOrders(params.churchId, query)),
);

/** O actor vem do token (via optionalAuth), nunca do corpo do pedido. */
function actorFrom(req: { auth?: Express.AuthContext }) {
  return { userId: req.auth?.userId, role: req.auth?.role };
}

export const createOrderController = route(
  { params: churchScopedParamSchema, body: createOrderSchema },
  async ({ params, body }, { req }) => {
    const order = await createOrder(params.churchId, body, actorFrom(req));
    return created(order, `/v1/churches/${params.churchId}/orders/${order.id}`);
  },
);

export const getOrderController = route({ params: orderParamSchema }, async ({ params }, { req }) =>
  ok(await getOrder(params.churchId, params.orderId, actorFrom(req))),
);

/** Publico pelo id: e por aqui que uma doacao anonima se acompanha. */
export const orderSummaryController = route({ params: orderParamSchema }, async ({ params }) =>
  ok(await getOrderSummary(params.churchId, params.orderId)),
);

export const myOrdersController = route(
  { query: paginationQuerySchema },
  async ({ query }, { req }) => {
    if (!req.auth) throw unauthenticated();
    return ok(await listMyOrders(req.auth.userId, query));
  },
);

export const confirmPaymentController = route(
  { params: orderParamSchema, body: confirmPaymentSchema },
  async ({ params, body }) => ok(await confirmPayment(params.churchId, params.orderId, body)),
);

export const revenueSummaryController = route(
  { params: churchScopedParamSchema },
  async ({ params }) => ok(await getRevenueSummary(params.churchId)),
);

// ---------------------------------------------------------------- NetShop

export const startCheckoutController = route(
  { params: orderParamSchema, body: startCheckoutSchema },
  async ({ params, body }) => ok(await startCheckout(params.churchId, params.orderId, body)),
);

export const paymentStatusController = route({ params: orderParamSchema }, async ({ params }) =>
  ok(await refreshPaymentStatus(params.churchId, params.orderId)),
);

export const listPayoutsController = route(
  { params: churchScopedParamSchema, query: listPayoutsQuerySchema },
  async ({ params, query }) => ok(await listPayouts(params.churchId, query)),
);

export const createPayoutController = route(
  { params: churchScopedParamSchema, body: createPayoutSchema },
  async ({ params, body }) => {
    const payout = await requestPayout(params.churchId, body);
    return created(payout, `/v1/churches/${params.churchId}/payouts/${payout.id}`);
  },
);

export const payoutStatusController = route({ params: payoutParamSchema }, async ({ params }) =>
  ok(await refreshPayoutStatus(params.churchId, params.payoutId)),
);

export const gatewayHealthController = route({}, async () => ok(await gatewayHealth()));

/**
 * Webhook do NetShop.
 *
 * Nao usa `route()` de proposito: o corpo chega como Buffer (montado em
 * app.ts) e a assinatura e calculada sobre esses bytes -- passa-lo por um
 * schema Zod obrigaria a parsear primeiro e a assinatura deixaria de fechar.
 *
 * Responde 200 a tudo o que nao seja assinatura invalida. Um 5xx faria o
 * NetShop repetir o evento durante 72 horas; e preferivel aceitar e
 * reconciliar pelo polling, que consulta a fonte de verdade.
 */
export const netshopWebhookController: RequestHandler = async (req, res, next) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
  const signature = req.header('X-NetShop-Signature') ?? undefined;

  try {
    const result = await handleWebhook(raw, signature);
    res.status(200).json({ received: true, ...result });
  } catch (error) {
    // Assinatura invalida (ou corpo que nem JSON e) e a unica recusa: nao e um
    // evento a reconciliar, e alguem a bater a porta.
    if (isAppError(error) && (error.code === 'UNAUTHENTICATED' || error.code === 'BAD_REQUEST')) {
      next(error);
      return;
    }

    logger.error({ err: error, requestId: req.id }, 'Falha a processar webhook do NetShop');
    res.status(200).json({ received: true, handled: false });
  }
};
