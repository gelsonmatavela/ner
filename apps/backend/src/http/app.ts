/**
 * Montagem da aplicacao Express.
 *
 * A ordem dos middlewares importa:
 *   log/correlacao -> /docs -> seguranca -> cors -> body -> rate limit
 *   -> rotas -> 404 -> error handler (sempre em ultimo)
 */
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env, isDevelopment } from '../config/env.js';
import { docsRouter } from '../docs/docs.routes.js';
import { AppError } from '../lib/errors.js';
import { errorHandler } from './middlewares/error-handler.js';
import { notFoundHandler } from './middlewares/not-found.js';
import { globalRateLimit } from './middlewares/rate-limit.js';
import { requestLogger } from './middlewares/request-logger.js';
import { apiRouter } from './routes.js';

function buildCors() {
  const allowed = new Set(env.CORS_ORIGINS);

  return cors({
    origin(origin, callback) {
      // Sem Origin: pedidos server-to-server, mobile e curl.
      if (!origin) return callback(null, true);
      if (allowed.has(origin) || allowed.has('*')) return callback(null, true);
      // Em desenvolvimento nao vale a pena bloquear quem experimenta a API.
      if (isDevelopment) return callback(null, true);
      callback(new AppError('FORBIDDEN', `Origem nao autorizada: ${origin}`));
    },
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
  });
}

export function createApp(): Express {
  const app = express();

  // Atras do Nginx/Traefik: sem isto o rate limit ve todos os pedidos como
  // vindos do proxy e o IP nos logs fica errado.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(requestLogger);

  // A UI do Swagger precisa de estilos e scripts inline, por isso e montada
  // antes do helmet global (e so expoe documentacao).
  app.use('/docs', helmet({ contentSecurityPolicy: false }), docsRouter);

  app.use(helmet());
  app.use(buildCors());

  // O webhook do NetShop e autenticado por HMAC-SHA256 sobre o corpo CRU. Tem
  // de ser montado antes do express.json: um corpo parseado e reserializado
  // nao reproduz os bytes assinados (ordem das chaves, espacos, escapes) e a
  // assinatura nunca fecharia.
  app.use('/v1/webhooks/netshop', express.raw({ type: '*/*', limit: '1mb' }));

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(globalRateLimit);

  app.use(apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
