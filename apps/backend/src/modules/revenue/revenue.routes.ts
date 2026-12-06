import { Router } from 'express';
import {
  attachMembership,
  authenticate,
  optionalAuth,
  requireRole,
} from '../../http/middlewares/authenticate.js';
import { checkoutRateLimit } from '../../http/middlewares/rate-limit.js';
import { resolveChurch } from '../../http/middlewares/resolve-church.js';
import {
  confirmPaymentController,
  createBeneficiaryController,
  createCatalogItemController,
  createOrderController,
  createPayoutController,
  gatewayHealthController,
  getBeneficiaryBalanceController,
  getCatalogItemController,
  getOrderController,
  listBeneficiariesController,
  listCatalogController,
  listOrdersController,
  listPayoutsController,
  myOrdersController,
  netshopWebhookController,
  orderSummaryController,
  paymentStatusController,
  payoutStatusController,
  revenueSummaryController,
  startCheckoutController,
} from './revenue.controller.js';

export const revenueRouter: Router = Router();

// O site publico conhece a igreja por slug ("ner"); a API trabalha com ids.
// Este middleware troca um pelo outro antes de qualquer controller correr.
revenueRouter.use('/churches/:churchId', resolveChurch);

/**
 * Quem pode fazer o que.
 *
 * O catalogo e PUBLICO: quem visita o site tem de poder ver o que ha a venda e
 * quanto custa, sem conta nenhuma.
 *
 * Criar encomendas tambem e publico, mas com uma regra no servico: uma doacao
 * pode ser anonima, um artigo do catalogo nao. Quem compra um livro ou se
 * inscreve num curso tem de ter conta -- e preciso saber a quem entregar.
 *
 * Tudo o que e dinheiro ja arrecadado -- saldos, resumo, liquidacoes,
 * confirmacao manual -- e TREASURER ou acima.
 */

// ------------------------------------------------------------------ publico

revenueRouter.get('/churches/:churchId/catalog', listCatalogController);
revenueRouter.get('/churches/:churchId/catalog/:slug', getCatalogItemController);

// optionalAuth: com sessao, a encomenda fica ligada a pessoa; sem sessao, so
// passam doacoes, e ficam anonimas.
revenueRouter.post('/churches/:churchId/orders', optionalAuth, createOrderController);

// O id da encomenda e um cuid: quem o tem foi quem a criou. Isto devolve so o
// estado do pagamento -- sem nome, sem telefone -- para o ecra de pagamento
// poder acompanhar sem obrigar a conta.
revenueRouter.get('/churches/:churchId/orders/:orderId/payment', paymentStatusController);
revenueRouter.get('/churches/:churchId/orders/:orderId/summary', orderSummaryController);
revenueRouter.post(
  '/churches/:churchId/orders/:orderId/checkout',
  checkoutRateLimit,
  optionalAuth,
  startCheckoutController,
);

// --------------------------------------------------- dono da encomenda ou tesoureiro

revenueRouter.get(
  '/churches/:churchId/orders/:orderId',
  optionalAuth,
  attachMembership,
  getOrderController,
);

/** O que esta pessoa comprou, doou ou em que se inscreveu, em todas as igrejas. */
revenueRouter.get('/me/orders', authenticate, myOrdersController);

// ------------------------------------------------------------ tesouraria

const treasurer = [authenticate, requireRole('TREASURER')] as const;

revenueRouter.get('/churches/:churchId/beneficiaries', ...treasurer, listBeneficiariesController);
revenueRouter.post('/churches/:churchId/beneficiaries', ...treasurer, createBeneficiaryController);
revenueRouter.get(
  '/churches/:churchId/beneficiaries/:beneficiaryId/balance',
  ...treasurer,
  getBeneficiaryBalanceController,
);

revenueRouter.post('/churches/:churchId/catalog', ...treasurer, createCatalogItemController);

revenueRouter.get('/churches/:churchId/orders', ...treasurer, listOrdersController);
revenueRouter.post(
  '/churches/:churchId/orders/:orderId/confirm',
  ...treasurer,
  confirmPaymentController,
);

revenueRouter.get('/churches/:churchId/payouts', ...treasurer, listPayoutsController);
revenueRouter.post(
  '/churches/:churchId/payouts',
  ...treasurer,
  checkoutRateLimit,
  createPayoutController,
);
revenueRouter.get('/churches/:churchId/payouts/:payoutId', ...treasurer, payoutStatusController);

revenueRouter.get('/churches/:churchId/revenue/summary', ...treasurer, revenueSummaryController);

// ------------------------------------------------------------------ gateway

/**
 * Webhook do NetShop. Publico de proposito -- e a gateway que chama, sem
 * sessao nossa. A autenticacao e a assinatura HMAC sobre o corpo cru, montado
 * em app.ts antes do parser de JSON.
 */
revenueRouter.post('/webhooks/netshop', netshopWebhookController);

/** Diagnostico da ligacao. Nao expoe credenciais, so se respondem e a que URL. */
revenueRouter.get(
  '/integrations/netshop/health',
  authenticate,
  gatewayHealthController,
);
