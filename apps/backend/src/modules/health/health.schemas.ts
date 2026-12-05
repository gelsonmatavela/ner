import { z } from 'zod';

export const healthResponseSchema = z
  .object({
    status: z.enum(['ok', 'degraded']),
    service: z.string(),
    version: z.string(),
    environment: z.string(),
    uptimeSeconds: z.number(),
    timestamp: z.iso.datetime(),
    checks: z.object({
      database: z.enum(['up', 'down']),
    }),
  })
  .meta({ id: 'HealthResponse' });

export const livenessResponseSchema = z
  .object({ status: z.literal('ok') })
  .meta({ id: 'LivenessResponse' });

export type HealthResponse = z.infer<typeof healthResponseSchema>;
