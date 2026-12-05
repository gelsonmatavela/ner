/**
 * Contrato unico de erro da API (seccao 3 do guia de arquitectura).
 *
 * Toda a resposta de erro -- venha de onde vier -- tem esta forma:
 *   { "error": { "code": "...", "message": "...", "details": ... } }
 *
 * Backend e clientes importam estes tipos do mesmo sitio para nao divergirem.
 */

export const API_ERROR_CODES = [
  'VALIDATION_ERROR',
  'BAD_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'PAYMENT_FAILED',
  'PROVIDER_ERROR',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

/** Mensagens em pt para mostrar ao utilizador quando o backend nao der uma melhor. */
export const API_ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  VALIDATION_ERROR: 'Os dados enviados sao invalidos.',
  BAD_REQUEST: 'Pedido invalido.',
  UNAUTHENTICATED: 'Precisa de iniciar sessao.',
  FORBIDDEN: 'Nao tem permissao para esta accao.',
  NOT_FOUND: 'Nao encontrado.',
  CONFLICT: 'Este registo entra em conflito com outro ja existente.',
  RATE_LIMITED: 'Demasiados pedidos. Tente novamente dentro de instantes.',
  PAYMENT_FAILED: 'O pagamento nao foi concluido.',
  PROVIDER_ERROR: 'O servico externo falhou. Tente novamente.',
  INTERNAL_ERROR: 'Ocorreu um erro inesperado.',
};

/** Type guard para o handler central dos clientes. */
export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const error = (value as { error: unknown }).error;
  if (typeof error !== 'object' || error === null) return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return typeof code === 'string' && typeof message === 'string';
}

/** Mensagem pronta a mostrar, com fallback por codigo. */
export function apiErrorMessage(value: unknown, fallback = API_ERROR_MESSAGES.INTERNAL_ERROR) {
  if (!isApiErrorBody(value)) return fallback;
  return value.error.message || API_ERROR_MESSAGES[value.error.code] || fallback;
}
