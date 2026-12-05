/**
 * Error handler central -- o unico sitio que transforma excepcoes em respostas.
 *
 * Formato de saida (igual para toda a API, consumido pelo api-client):
 *   { "error": { "code", "message", "details", "requestId" } }
 */
import type { ApiErrorBody, ApiErrorCode } from '@igreja/shared';
import { API_ERROR_MESSAGES } from '@igreja/shared';
import type { ErrorRequestHandler, Request, Response } from 'express';
import { ZodError } from 'zod';
import { isProduction } from '../../config/env.js';
import { AppError, isAppError, validationError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

/**
 * Erros conhecidos do Prisma identificados pela forma (code "Pxxxx"), sem
 * depender de classes internas que mudam entre versoes do client.
 */
function fromPrismaError(error: unknown): AppError | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, meta, name } = error as { code?: unknown; meta?: unknown; name?: unknown };
  if (typeof code !== 'string' || !/^P\d{4}$/.test(code)) return null;
  if (typeof name === 'string' && !name.startsWith('Prisma')) return null;

  const target = (meta as { target?: string[] } | undefined)?.target;
  const field = Array.isArray(target) ? target.join(', ') : undefined;

  switch (code) {
    case 'P2002':
      return new AppError(
        'CONFLICT',
        `Ja existe um registo com este valor${field ? `: ${field}` : ''}.`,
        {
          details: { field },
        },
      );
    case 'P2003':
      return new AppError('CONFLICT', 'Referencia invalida: o registo relacionado nao existe.');
    case 'P2025':
      return new AppError('NOT_FOUND', 'Registo nao encontrado.');
    default:
      return null;
  }
}

function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (error instanceof ZodError) return validationError(undefined, error.issues);

  const prismaError = fromPrismaError(error);
  if (prismaError) return prismaError;

  // Body JSON mal formado: o express.json() lanca um SyntaxError com status 400.
  if (error instanceof SyntaxError && 'body' in error) {
    return new AppError('BAD_REQUEST', 'O corpo do pedido nao e JSON valido.');
  }

  return new AppError('INTERNAL_ERROR', API_ERROR_MESSAGES.INTERNAL_ERROR, { cause: error });
}

function buildBody(appError: AppError, requestId: string | undefined): ApiErrorBody {
  const code: ApiErrorCode = appError.code;
  // Em producao nunca expomos detalhes internos de um 500.
  const message =
    appError.status >= 500 && isProduction ? API_ERROR_MESSAGES[code] : appError.message;

  return {
    error: {
      code,
      message,
      ...(appError.details !== undefined ? { details: appError.details } : {}),
      ...(requestId ? { requestId } : {}),
    },
  };
}

export const errorHandler: ErrorRequestHandler = (error, req: Request, res: Response, _next) => {
  const appError = toAppError(error);
  // req.id vem do pino-http e pode ser string ou numero.
  const requestId = req.id === undefined ? undefined : String(req.id);

  const context = {
    err: appError.expected ? { code: appError.code, message: appError.message } : error,
    requestId,
    method: req.method,
    url: req.originalUrl,
    status: appError.status,
  };

  if (appError.expected) {
    logger.warn(context, 'pedido rejeitado');
  } else {
    logger.error(context, 'erro nao tratado');
  }

  // Se a resposta ja comecou a ser enviada, so podemos cortar a ligacao.
  if (res.headersSent) {
    res.end();
    return;
  }

  res.status(appError.status).json(buildBody(appError, requestId));
};
