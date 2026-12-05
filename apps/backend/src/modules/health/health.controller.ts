import { ok, route } from '../../http/handler.js';
import { getHealth } from './health.service.js';

/** Estado completo: usado pelo healthcheck do Docker e pela monitorizacao. */
export const healthController = route({}, async () => {
  const health = await getHealth();
  // 503 quando a base de dados esta em baixo -- o orquestrador tira o
  // contentor de servico em vez de lhe mandar trafego.
  return { status: health.status === 'ok' ? 200 : 503, body: health };
});

/** Liveness: responde sempre que o processo esta vivo (nao toca na BD). */
export const livenessController = route({}, () => ok({ status: 'ok' as const }));
