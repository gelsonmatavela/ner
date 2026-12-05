/**
 * Documentacao OpenAPI do modulo.
 *
 * Vive separada do router de proposito: este ficheiro so importa schemas, por
 * isso o `pnpm gen:api` consegue produzir o openapi.json sem base de dados,
 * sem cliente Prisma gerado e sem .env (util em CI).
 */
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { errorResponses } from '../../http/schemas.js';
import {
  churchIdParamSchema,
  churchListSchema,
  churchSchema,
  churchSlugParamSchema,
  createChurchSchema,
  listChurchesQuerySchema,
} from './churches.schemas.js';

const TAGS = ['Igrejas'];

export const churchesPaths: ZodOpenApiPathsObject = {
  '/v1/churches': {
    get: {
      summary: 'Listar igrejas',
      description: 'Lista paginada de igrejas, com pesquisa por nome ou slug e filtro de estado.',
      tags: TAGS,
      requestParams: { query: listChurchesQuerySchema },
      responses: {
        200: {
          description: 'Lista de igrejas',
          content: { 'application/json': { schema: churchListSchema } },
        },
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
    post: {
      summary: 'Criar igreja',
      description:
        'Cria um novo tenant. O slug tem de ser unico -- e o endereco publico da igreja.',
      tags: TAGS,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: createChurchSchema } },
      },
      responses: {
        201: {
          description: 'Igreja criada',
          content: { 'application/json': { schema: churchSchema } },
        },
        409: errorResponses[409],
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },
  '/v1/churches/{churchId}': {
    get: {
      summary: 'Obter igreja por id',
      tags: TAGS,
      requestParams: { path: churchIdParamSchema },
      responses: {
        200: {
          description: 'Igreja',
          content: { 'application/json': { schema: churchSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },
  '/v1/churches/slug/{slug}': {
    get: {
      summary: 'Obter igreja por slug',
      description: 'Usado pelo website publico para resolver o endereco /[igreja].',
      tags: TAGS,
      requestParams: { path: churchSlugParamSchema },
      responses: {
        200: {
          description: 'Igreja',
          content: { 'application/json': { schema: churchSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },
};
