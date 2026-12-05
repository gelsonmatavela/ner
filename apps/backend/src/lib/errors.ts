/**
 * Erros da aplicacao.
 *
 * Todo o erro que chega ao cliente sai no formato unico definido em
 * @igreja/shared: { error: { code, message, details, requestId } }.
 * Lancar AppError (ou um dos atalhos) em qualquer camada; o error handler
 * trata do resto.
 */
import type { ApiErrorCode } from '@igreja/shared';

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 422,
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  PAYMENT_FAILED: 402,
  PROVIDER_ERROR: 502,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;
  /** true = erro esperado (nao e bug). Controla o nivel de log. */
  readonly expected: boolean;

  constructor(
    code: ApiErrorCode,
    message: string,
    options: { details?: unknown; status?: number; cause?: unknown } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = code;
    this.status = options.status ?? STATUS_BY_CODE[code];
    this.details = options.details;
    this.expected = this.status < 500;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError('BAD_REQUEST', message, { details });

export const unauthenticated = (message = 'Precisa de iniciar sessao.') =>
  new AppError('UNAUTHENTICATED', message);

export const forbidden = (message = 'Nao tem permissao para esta accao.') =>
  new AppError('FORBIDDEN', message);

/** notFound('Igreja') -> "Igreja nao encontrada." */
export const notFound = (resource = 'Recurso', message?: string) =>
  new AppError('NOT_FOUND', message ?? `${resource} nao encontrado.`);

export const conflict = (message: string, details?: unknown) =>
  new AppError('CONFLICT', message, { details });

export const validationError = (message = 'Os dados enviados sao invalidos.', details?: unknown) =>
  new AppError('VALIDATION_ERROR', message, { details });

export const providerError = (message: string, cause?: unknown) =>
  new AppError('PROVIDER_ERROR', message, { cause });

export const internalError = (message = 'Ocorreu um erro inesperado.', cause?: unknown) =>
  new AppError('INTERNAL_ERROR', message, { cause });

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
