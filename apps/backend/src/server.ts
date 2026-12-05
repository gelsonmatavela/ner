/**
 * Arranque e paragem limpa do processo.
 *
 * Em producao o contentor recebe SIGTERM: paramos de aceitar ligacoes novas,
 * deixamos terminar os pedidos em curso e so depois fechamos a base de dados.
 */
import { env } from './config/env.js';
import { createApp } from './http/app.js';
import { logger } from './lib/logger.js';
import { disconnectDatabase } from './lib/prisma.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const app = createApp();

const server = app.listen(env.PORT, env.HOST, () => {
  logger.info(
    { port: env.PORT, host: env.HOST, env: env.NODE_ENV, docs: `${env.API_URL}/docs` },
    `${env.APP_NAME} a ouvir`,
  );
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'a encerrar...');

  const forceExit = setTimeout(() => {
    logger.error('encerramento demorou demasiado, a forcar saida');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await disconnectDatabase();
    logger.info('encerrado com sucesso');
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'falha ao encerrar');
    process.exit(1);
  }
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'promessa rejeitada sem tratamento');
  void shutdown('unhandledRejection');
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'excepcao nao capturada');
  void shutdown('uncaughtException');
});
