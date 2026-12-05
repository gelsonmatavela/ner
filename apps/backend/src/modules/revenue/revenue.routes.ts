import { Router } from 'express';
import { checkoutRateLimit } from '../../http/middlewares/rate-limit.js';
import {
  confirmPaymentController,
  createBeneficiaryController,
  createCatalogItemController,
  createOrderController,
  createPayoutController,
  gatewayHealthController,
  getBeneficiaryBalanceController,
  getOrderController,
  listBeneficiariesController,
  listCatalogController,
  listOrdersController,
  listPayoutsController,
  netshopWebhookController,
  paymentStatusController,
  payoutStatusController,
  revenueSummaryController,
  startCheckoutController,
} from './revenue.controller.js';

export const revenueRouter: Router = Router();

// AVISO (fase 2): sem autenticacao ainda. Quando o modulo de auth existir:
//   - criar catalogo, beneficiarios e confirmar pagamentos -> TREASURER+
//   - ver o resumo, os saldos e liquidar (payouts) -> TREASURER+
//   - criar encomendas e pagar (doar, comprar, inscrever) -> publico
//   - o webhook fica publico, autenticado pela assinatura HMAC
revenueRouter.get('/churches/:churchId/beneficiaries', listBeneficiariesController);
revenueRouter.post('/churches/:churchId/beneficiaries', createBeneficiaryController);
revenueRouter.get(
  '/churches/:churchId/beneficiaries/:beneficiaryId/balance',
  getBeneficiaryBalanceController,
);

revenueRouter.get('/churches/:churchId/catalog', listCatalogController);
revenueRouter.post('/churches/:churchId/catalog', createCatalogItemController);

revenueRouter.get('/churches/:churchId/orders', listOrdersController);
revenueRouter.post('/churches/:churchId/orders', createOrderController);
revenueRouter.get('/churches/:churchId/orders/:orderId', getOrderController);
revenueRouter.post('/churches/:churchId/orders/:orderId/confirm', confirmPaymentController);

// ---------------------------------------------------------------- pagamentos

// Limite proprio: cada chamada cria uma cobranca real na gateway.
revenueRouter.post(
  '/churches/:churchId/orders/:orderId/checkout',
  checkoutRateLimit,
  startCheckoutController,
);
// Consultado em ciclo pelo browser enquanto o cliente marca o PIN.
revenueRouter.get('/churches/:churchId/orders/:orderId/payment', paymentStatusController);

// ----------------------------------------------------------------- payouts

revenueRouter.get('/churches/:churchId/payouts', listPayoutsController);
revenueRouter.post('/churches/:churchId/payouts', checkoutRateLimit, createPayoutController);
revenueRouter.get('/churches/:churchId/payouts/:payoutId', payoutStatusController);

revenueRouter.get('/churches/:churchId/revenue/summary', revenueSummaryController);

// ------------------------------------------------------------------ gateway

/**
 * Webhook do NetShop. Publico de proposito -- e a gateway que chama, sem
 * sessao nossa. A autenticacao e a assinatura HMAC sobre o corpo cru, montado
 * em app.ts antes do parser de JSON.
 */
revenueRouter.post('/webhooks/netshop', netshopWebhookController);

/** Valida a Base URL e as credenciais. Util antes de abrir ao publico. */
revenueRouter.get('/integrations/netshop/health', gatewayHealthController);
