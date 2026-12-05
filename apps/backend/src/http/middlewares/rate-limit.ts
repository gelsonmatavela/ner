import rateLimit from 'express-rate-limit';
import { env, isTest } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

/**
 * Limite global de pedidos por IP. Rotas sensiveis (login, pagamentos) vao
 * ter limites proprios mais apertados nas fases seguintes.
 */
export const globalRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Nos testes o limite seria partilhado entre casos e torna-los-ia instaveis.
  skip: () => isTest,
  handler: (_req, _res, next) => {
    next(new AppError('RATE_LIMITED', 'Demasiados pedidos. Tente novamente dentro de instantes.'));
  },
});
