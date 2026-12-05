import { z } from 'zod';
import { created, ok, route } from '../../http/handler.js';
import { paginationQuerySchema } from '../../http/schemas.js';
import {
  beneficiaryParamSchema,
  churchScopedParamSchema,
  confirmPaymentSchema,
  createBeneficiarySchema,
  createCatalogItemSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  orderParamSchema,
  REVENUE_SOURCES,
} from './revenue.schemas.js';
import {
  confirmPayment,
  createBeneficiary,
  createCatalogItem,
  createOrder,
  getBeneficiaryBalance,
  getOrder,
  getRevenueSummary,
  listBeneficiaries,
  listCatalogItems,
  listOrders,
} from './revenue.service.js';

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

export const listOrdersController = route(
  { params: churchScopedParamSchema, query: listOrdersQuerySchema },
  async ({ params, query }) => ok(await listOrders(params.churchId, query)),
);

export const createOrderController = route(
  { params: churchScopedParamSchema, body: createOrderSchema },
  async ({ params, body }) => {
    const order = await createOrder(params.churchId, body);
    return created(order, `/v1/churches/${params.churchId}/orders/${order.id}`);
  },
);

export const getOrderController = route({ params: orderParamSchema }, async ({ params }) =>
  ok(await getOrder(params.churchId, params.orderId)),
);

export const confirmPaymentController = route(
  { params: orderParamSchema, body: confirmPaymentSchema },
  async ({ params, body }) => ok(await confirmPayment(params.churchId, params.orderId, body)),
);

export const revenueSummaryController = route(
  { params: churchScopedParamSchema },
  async ({ params }) => ok(await getRevenueSummary(params.churchId)),
);
