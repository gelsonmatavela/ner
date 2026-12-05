/**
 * Documentacao OpenAPI do modulo (so importa schemas -- ver churches.docs.ts).
 */
import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { errorResponses } from '../../http/schemas.js';
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  sessionSchema,
  updateProfileSchema,
  userSchema,
} from './auth.schemas.js';

const TAGS = ['Contas'];

/** Rotas que precisam de `Authorization: Bearer <accessToken>`. */
const BEARER = [{ bearerAuth: [] }];

export const authPaths: ZodOpenApiPathsObject = {
  '/v1/auth/register': {
    post: {
      summary: 'Criar conta',
      description: [
        'Cria a conta e abre sessao de imediato -- quem acabou de se registar',
        'nao devia ter de escrever a palavra-passe outra vez.',
        '',
        'O telemovel e opcional, mas sem ele so se pode pagar por cartao.',
        'Com `churchSlug`, a pessoa fica membro dessa igreja (como MEMBER).',
      ].join('\n'),
      tags: TAGS,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: registerSchema } },
      },
      responses: {
        201: {
          description: 'Conta criada e sessao aberta',
          content: { 'application/json': { schema: sessionSchema } },
        },
        400: errorResponses[400],
        409: errorResponses[409],
        422: errorResponses[422],
        429: errorResponses[429],
        500: errorResponses[500],
      },
    },
  },

  '/v1/auth/login': {
    post: {
      summary: 'Entrar',
      description: [
        'Devolve um token de acesso (15 min) e um de renovacao (30 dias).',
        '',
        'Credenciais erradas respondem sempre 401 com a mesma mensagem, quer o',
        'email exista quer nao -- e demoram o mesmo tempo. Distinguir diria a',
        'quem tenta quais os emails registados.',
      ].join('\n'),
      tags: TAGS,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: loginSchema } },
      },
      responses: {
        200: {
          description: 'Sessao aberta',
          content: { 'application/json': { schema: sessionSchema } },
        },
        401: errorResponses[401],
        422: errorResponses[422],
        429: errorResponses[429],
        500: errorResponses[500],
      },
    },
  },

  '/v1/auth/refresh': {
    post: {
      summary: 'Renovar a sessao',
      description:
        'Troca um token de renovacao valido por um par novo. O token de acesso dura 15 minutos; renove antes de expirar.',
      tags: TAGS,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: refreshSchema } },
      },
      responses: {
        200: {
          description: 'Sessao renovada',
          content: { 'application/json': { schema: sessionSchema } },
        },
        401: errorResponses[401],
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },

  '/v1/auth/me': {
    get: {
      summary: 'Quem esta autenticado',
      tags: TAGS,
      security: BEARER,
      responses: {
        200: { description: 'Conta', content: { 'application/json': { schema: userSchema } } },
        401: errorResponses[401],
        500: errorResponses[500],
      },
    },
    patch: {
      summary: 'Actualizar o perfil',
      description: 'Nome e telemovel. O email nao muda por aqui.',
      tags: TAGS,
      security: BEARER,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: updateProfileSchema } },
      },
      responses: {
        200: { description: 'Conta', content: { 'application/json': { schema: userSchema } } },
        400: errorResponses[400],
        401: errorResponses[401],
        409: errorResponses[409],
        422: errorResponses[422],
        500: errorResponses[500],
      },
    },
  },

  '/v1/auth/change-password': {
    post: {
      summary: 'Mudar a palavra-passe',
      description: 'Exige a palavra-passe actual. Os tokens ja emitidos continuam validos ate expirar.',
      tags: TAGS,
      security: BEARER,
      requestBody: {
        required: true,
        content: { 'application/json': { schema: changePasswordSchema } },
      },
      responses: {
        200: {
          description: 'Palavra-passe mudada',
          content: { 'application/json': { schema: z.object({ changed: z.literal(true) }) } },
        },
        401: errorResponses[401],
        422: errorResponses[422],
        429: errorResponses[429],
        500: errorResponses[500],
      },
    },
  },
};
