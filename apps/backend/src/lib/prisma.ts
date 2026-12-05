/**
 * Instancia unica do Prisma Client.
 *
 * O Prisma 7 usa driver adapters: a ligacao ao Postgres e feita pelo `pg`
 * (PrismaPg) e nao por um engine proprio. Cada instancia cria o seu pool, por
 * isso existe exactamente uma por processo.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { env, isDevelopment } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { logger } from './logger.js';

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({
  adapter,
  log: isDevelopment
    ? [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ]
    : [{ emit: 'stdout', level: 'error' }],
});

if (isDevelopment) {
  prisma.$on('query', (event) => {
    logger.debug({ query: event.query, params: event.params, ms: event.duration }, 'prisma query');
  });
}

/** Usado pelo /health/ready e pelo healthcheck do Docker. */
export async function checkDatabase(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error({ err: error }, 'base de dados inacessivel');
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}

export type { PrismaClient };
