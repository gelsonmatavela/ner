/**
 * Documentacao OpenAPI do modulo (so importa schemas -- ver churches.docs.ts).
 */
import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { errorResponses } from '../../http/schemas.js';
import {
  appointmentListSchema,
  appointmentParamSchema,
  appointmentSchema,
  cancelAppointmentSchema,
  churchScopedParamSchema,
  clinicalNotesSchema,
  confirmAppointmentSchema,
  createAppointmentSchema,
  createTherapistSchema,
  listAppointmentsQuerySchema,
  listTherapistsQuerySchema,
  therapistListSchema,
  therapistParamSchema,
  therapistPublicSchema,
  updateTherapistSchema,
  urgentQueueItemSchema,
} from './therapy.schemas.js';

const TAGS = ['Terapia'];

/** Repetido em cada rota que toca em dados de uma consulta. */
const CONFIDENCIAL = [
  '',
  'CONFIDENCIALIDADE: o motivo de um pedido e as notas clinicas sao do',
  'paciente e do psicologo que o atende. A administracao da igreja gere a',
  'seccao -- aprova voluntarios, ve numeros -- mas nao le consultas.',
].join('\n');

export const therapyPaths: ZodOpenApiPathsObject = {
  '/v1/churches/{churchId}/therapists': {
    get: {
      summary: 'Psicologos disponiveis (publico)',
      description: [
        'Quem atende nesta igreja, para quem procura ajuda.',
        '',
        'PUBLICO de proposito: obrigar a criar conta so para ver a lista',
        'afastaria exactamente quem mais hesita em pedir ajuda. A conta so e',
        'precisa para marcar.',
        '',
        'Devolve apenas voluntarios aprovados (ACTIVE). Nao traz email nem',
        'telefone: o contacto faz-se marcando, para o pedido ficar registado.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema, query: listTherapistsQuerySchema },
      responses: {
        200: {
          description: 'Psicologos',
          content: { 'application/json': { schema: therapistListSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
    post: {
      summary: 'Registar psicologo voluntario',
      description: 'Cria o perfil. Nasce PENDING: so aparece no site depois de aprovado.',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      requestBody: { content: { 'application/json': { schema: createTherapistSchema } } },
      responses: {
        201: {
          description: 'Perfil criado',
          content: { 'application/json': { schema: therapistPublicSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        409: errorResponses[409],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/therapists/{therapistId}': {
    get: {
      summary: 'Detalhe de um psicologo (publico)',
      tags: TAGS,
      requestParams: { path: therapistParamSchema },
      responses: {
        200: {
          description: 'Psicologo',
          content: { 'application/json': { schema: therapistPublicSchema } },
        },
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
    patch: {
      summary: 'Actualizar perfil',
      description: [
        'O proprio psicologo muda o que e dele: biografia, agenda, e estar ou',
        'nao de servico. So a administracao muda o `status` -- caso contrario',
        'um voluntario aprovava-se a si mesmo.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: therapistParamSchema },
      requestBody: { content: { 'application/json': { schema: updateTherapistSchema } } },
      responses: {
        200: {
          description: 'Perfil actualizado',
          content: { 'application/json': { schema: therapistPublicSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments': {
    post: {
      summary: 'Pedir atendimento',
      description: [
        'Duas portas de entrada:',
        '',
        '  SCHEDULED  escolhe-se o psicologo e a hora',
        '  URGENT     nao se escolhe ninguem: o pedido fica visivel a todos os',
        '             voluntarios de servico e o PRIMEIRO a aceitar assume-o',
        '',
        'Exige conta. Ao contrario de uma doacao, que pode ser anonima, um',
        'atendimento tem de poder ser retomado e quem atende precisa de saber',
        'com quem fala.',
        CONFIDENCIAL,
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      requestBody: { content: { 'application/json': { schema: createAppointmentSchema } } },
      responses: {
        201: {
          description: 'Pedido criado',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        404: errorResponses[404],
        409: errorResponses[409],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/me/appointments': {
    get: {
      summary: 'Os meus pedidos de atendimento',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema, query: listAppointmentsQuerySchema },
      responses: {
        200: {
          description: 'Pedidos',
          content: { 'application/json': { schema: appointmentListSchema } },
        },
        401: errorResponses[401],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}': {
    get: {
      summary: 'Detalhe de um pedido',
      description: [
        'Visivel ao paciente e ao psicologo atribuido -- e a mais ninguem.',
        '',
        'Quem nao for um dos dois recebe 404 e nao 403: responder "existe, mas',
        'nao e seu" ja confirmava que aquela pessoa anda em consultas.',
        CONFIDENCIAL,
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      responses: {
        200: {
          description: 'Pedido',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}/cancel': {
    post: {
      summary: 'Cancelar',
      description: 'Os dois lados podem cancelar. O motivo fica visivel ao outro.',
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      requestBody: { content: { 'application/json': { schema: cancelAppointmentSchema } } },
      responses: {
        200: {
          description: 'Cancelado',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        404: errorResponses[404],
        409: errorResponses[409],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/therapy/queue': {
    get: {
      summary: 'Fila de urgencias (psicologos de servico)',
      description: [
        'Pedidos urgentes que ninguem assumiu ainda.',
        '',
        'NAO devolve o motivo escrito pelo paciente: enquanto ninguem assumir',
        'o caso, o texto nao circula por todos os voluntarios de servico. Quem',
        'aceita passa a ler o pedido inteiro.',
        '',
        'Tambem so leva o PRIMEIRO nome -- chega para tratar a pessoa por ela,',
        'sem a identificar numa lista que varios tem aberta.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema },
      responses: {
        200: {
          description: 'Fila',
          content: { 'application/json': { schema: z.array(urgentQueueItemSchema) } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/therapy/agenda': {
    get: {
      summary: 'A minha agenda (psicologo)',
      tags: TAGS,
      requestParams: { path: churchScopedParamSchema, query: listAppointmentsQuerySchema },
      responses: {
        200: {
          description: 'Agenda',
          content: { 'application/json': { schema: appointmentListSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}/accept': {
    post: {
      summary: 'Assumir uma urgencia',
      description: [
        'O primeiro a chegar fica com ela.',
        '',
        'A corrida resolve-se na base de dados, por update condicional: dois',
        'psicologos a carregar no mesmo instante geram dois UPDATEs, mas o',
        'segundo ja nao encontra o pedido por atribuir e recebe 409.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      responses: {
        200: {
          description: 'Assumido',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        409: errorResponses[409],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}/confirm': {
    post: {
      summary: 'Confirmar a hora (psicologo)',
      description: 'Fecha a hora e cria a sala de video.',
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      requestBody: { content: { 'application/json': { schema: confirmAppointmentSchema } } },
      responses: {
        200: {
          description: 'Confirmado',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        404: errorResponses[404],
        409: errorResponses[409],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}/start': {
    post: {
      summary: 'Comecar a sessao (psicologo)',
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      responses: {
        200: {
          description: 'A decorrer',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        404: errorResponses[404],
        409: errorResponses[409],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}/end': {
    post: {
      summary: 'Terminar a sessao (psicologo)',
      description:
        'Fecha a consulta e apaga a sala: um nome de sala que sobrevive e uma porta que fica aberta.',
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      responses: {
        200: {
          description: 'Terminada',
          content: { 'application/json': { schema: appointmentSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },

  '/v1/churches/{churchId}/appointments/{appointmentId}/notes': {
    get: {
      summary: 'Ler as notas clinicas (so o psicologo que atende)',
      description: [
        'O caderno do psicologo.',
        '',
        'NUNCA sai para o paciente nem para a administracao -- nao ha um unico',
        'outro caminho de leitura que as devolva. Nem o detalhe da marcacao as',
        'inclui.',
      ].join('\n'),
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      responses: {
        200: {
          description: 'Notas',
          content: { 'application/json': { schema: clinicalNotesSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
    put: {
      summary: 'Guardar as notas clinicas (so o psicologo que atende)',
      tags: TAGS,
      requestParams: { path: appointmentParamSchema },
      requestBody: { content: { 'application/json': { schema: clinicalNotesSchema } } },
      responses: {
        200: {
          description: 'Guardadas',
          content: { 'application/json': { schema: clinicalNotesSchema } },
        },
        401: errorResponses[401],
        403: errorResponses[403],
        404: errorResponses[404],
        500: errorResponses[500],
      },
    },
  },
};
