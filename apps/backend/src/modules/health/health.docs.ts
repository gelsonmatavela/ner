/**
 * Documentacao OpenAPI do modulo (so importa schemas -- ver churches.docs.ts).
 */
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { healthResponseSchema, livenessResponseSchema } from './health.schemas.js';

export const healthPaths: ZodOpenApiPathsObject = {
  '/health': {
    get: {
      summary: 'Estado da API',
      description:
        'Devolve 200 quando a API e a base de dados estao operacionais e 503 quando algum dos componentes esta em baixo.',
      tags: ['Sistema'],
      responses: {
        200: {
          description: 'Tudo operacional',
          content: { 'application/json': { schema: healthResponseSchema } },
        },
        503: {
          description: 'Algum componente em baixo',
          content: { 'application/json': { schema: healthResponseSchema } },
        },
      },
    },
  },
  '/health/live': {
    get: {
      summary: 'Liveness',
      description: 'Confirma que o processo esta vivo. Nao consulta a base de dados.',
      tags: ['Sistema'],
      responses: {
        200: {
          description: 'Processo vivo',
          content: { 'application/json': { schema: livenessResponseSchema } },
        },
      },
    },
  },
};
