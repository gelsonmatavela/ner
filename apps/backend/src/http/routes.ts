/**
 * Mapa de rotas da API.
 *
 * /health*        fora da versao (infra-estrutura)
 * /v1/*           API versionada consumida por admin, platform e mobile
 *
 * Cada modulo novo exporta um router e um fragmento de OpenAPI e e registado
 * aqui e em src/docs/openapi.ts.
 */
import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { churchesRouter } from '../modules/churches/churches.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';
import { revenueRouter } from '../modules/revenue/revenue.routes.js';
import { therapyRouter } from '../modules/therapy/therapy.routes.js';

export const apiRouter: Router = Router();

apiRouter.use(healthRouter);

const v1 = Router();
v1.use(authRouter);
v1.use(churchesRouter);
v1.use(revenueRouter);
v1.use(therapyRouter);

apiRouter.use('/v1', v1);
