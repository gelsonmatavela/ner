import type { RequestHandler } from 'express';
import { AppError } from '../../lib/errors.js';

/** Ultima rota registada: qualquer URL desconhecido sai no formato de erro padrao. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError('NOT_FOUND', `Rota nao encontrada: ${req.method} ${req.originalUrl}`));
};
