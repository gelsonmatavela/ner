import { Router } from 'express';
import { healthController, livenessController } from './health.controller.js';

export const healthRouter: Router = Router();

healthRouter.get('/health', healthController);
healthRouter.get('/health/live', livenessController);
