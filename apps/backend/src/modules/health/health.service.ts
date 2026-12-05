import { env } from '../../config/env.js';
import { checkDatabase } from '../../lib/prisma.js';
import type { HealthResponse } from './health.schemas.js';

const VERSION = process.env['APP_VERSION'] ?? '0.1.0';

export async function getHealth(): Promise<HealthResponse> {
  const databaseUp = await checkDatabase();

  return {
    status: databaseUp ? 'ok' : 'degraded',
    service: env.APP_NAME,
    version: VERSION,
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      database: databaseUp ? 'up' : 'down',
    },
  };
}
