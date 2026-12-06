/**
 * Documento OpenAPI gerado a partir dos schemas Zod dos modulos.
 *
 * Nao existe um segundo sitio onde a API seja descrita: o que esta nos
 * schemas e o que aparece em /docs e no cliente tipado
 * (packages/api-client corre `openapi-typescript` sobre este JSON).
 */
import { createDocument } from 'zod-openapi';
import { errorResponseSchema, paginationMetaSchema } from '../http/schemas.js';
import { authPaths } from '../modules/auth/auth.docs.js';
import { churchesPaths } from '../modules/churches/churches.docs.js';
import { healthPaths } from '../modules/health/health.docs.js';
import { revenuePaths } from '../modules/revenue/revenue.docs.js';
import { therapyPaths } from '../modules/therapy/therapy.docs.js';

// Sem `env` de proposito (ver nota em churches.docs.ts): assim o documento
// gera-se tambem em CI, onde nao ha .env nem base de dados.
const apiUrl = process.env['API_URL'] ?? 'http://localhost:3333';
const environment = process.env['NODE_ENV'] ?? 'development';

export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'Igreja Sustentavel API',
    version: '0.1.0',
    description: [
      'API da plataforma Igreja Sustentavel.',
      '',
      'Convencoes:',
      '- Listas respondem `{ data, meta }` com paginacao por `page`/`pageSize`.',
      '- Erros respondem sempre `{ error: { code, message, details, requestId } }`.',
      '- Datas em ISO 8601 (UTC). Dinheiro em centavos (inteiro).',
      '- Multi-tenant: os recursos de uma igreja vivem sob `/v1/churches/{churchId}`.',
    ].join('\n'),
    contact: { name: 'Igreja Sustentavel' },
    license: { name: 'MIT' },
  },
  servers: [
    { url: apiUrl, description: environment },
    { url: 'http://localhost:3333', description: 'local' },
  ],
  tags: [
    { name: 'Sistema', description: 'Estado e diagnostico da API.' },
    { name: 'Contas', description: 'Registo, entrada e perfil de quem usa a plataforma.' },
    { name: 'Igrejas', description: 'Tenants da plataforma.' },
    {
      name: 'Receitas',
      description:
        'De onde vem o dinheiro e para quem vai: dizimos, ofertas, artigos, musica, bilhetes e cursos.',
    },
    {
      name: 'Terapia',
      description:
        'Psicologos voluntarios da igreja e os atendimentos que fazem. O motivo de um pedido e as notas clinicas sao do paciente e de quem o atende -- a administracao da igreja nao os le.',
    },
  ],
  paths: {
    ...healthPaths,
    ...authPaths,
    ...churchesPaths,
    ...revenuePaths,
    ...therapyPaths,
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Token de acesso obtido em /v1/auth/login ou /v1/auth/register.',
      },
    },
    // Garante que estes componentes existem no documento mesmo quando ainda
    // nao sao referenciados por nenhuma rota.
    schemas: {
      ErrorResponse: errorResponseSchema,
      PaginationMeta: paginationMetaSchema,
    },
  },
});

export type OpenApiDocument = typeof openApiDocument;
