/**
 * Logger unico da aplicacao (pino).
 *
 * Em desenvolvimento usa pino-pretty; em producao escreve JSON numa linha,
 * pronto para agregadores de logs. Campos sensiveis sao removidos.
 */
import { pino } from 'pino';
import { env, isDevelopment, isTest } from '../config/env.js';

export const logger = pino({
  level: isTest ? 'silent' : env.LOG_LEVEL,
  base: { service: 'backend' },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.body.password',
      'req.body.passwordConfirmation',
      'req.body.token',
      'res.headers["set-cookie"]',
      '*.passwordHash',
    ],
    censor: '[redacted]',
  },
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname,service' },
      }
    : undefined,
});

export type Logger = typeof logger;
