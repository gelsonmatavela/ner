import { Router } from 'express';
import {
  confirmPaymentController,
  createBeneficiaryController,
  createCatalogItemController,
  createOrderController,
  getBeneficiaryBalanceController,
  getOrderController,
  listBeneficiariesController,
  listCatalogController,
  listOrdersController,
  revenueSummaryController,
} from './revenue.controller.js';

export const revenueRouter: Router = Router();

// AVISO (fase 2): sem autenticacao ainda. Quando o modulo de auth existir:
//   - criar catalogo, beneficiarios e confirmar pagamentos -> TREASURER+
//   - ver o resumo e os saldos -> TREASURER+
//   - criar encomendas (doar, comprar, inscrever) -> publico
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

revenueRouter.get('/churches/:churchId/revenue/summary', revenueSummaryController);
