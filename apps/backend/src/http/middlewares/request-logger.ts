/**
 * Log de pedidos + identificador de correlacao.
 *
 * O X-Request-Id vindo do reverse proxy e respeitado; caso contrario geramos
 * um. O mesmo id aparece nos logs, no header da resposta e no corpo dos erros.
 */
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { pinoHttp } from 'pino-http';
import { logger } from '../../lib/logger.js';

export const requestLogger: RequestHandler = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const id = (Array.isArray(incoming) ? incoming[0] : incoming) ?? randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  // Os erros sao registados pelo error handler; aqui so interessa o acesso.
  customLogLevel: (_req, res, error) => {
    if (error || res.statusCode >= 500) return 'silent';
    if (res.statusCode >= 400) return 'silent';
    return 'info';
  },
  customSuccessMessage: (req, res) => `${req.method} ${req.url} -> ${res.statusCode}`,
  autoLogging: {
    ignore: (req) => req.url === '/health/live' || req.url === '/favicon.ico',
  },
});
