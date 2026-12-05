/**
 * Blocos de schema reutilizados por todos os modulos.
 *
 * Tudo o que esta aqui aparece no OpenAPI como componente reutilizavel
 * (via `.meta({ id })`), para o api-client gerar tipos limpos.
 */
import { API_ERROR_CODES, DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@igreja/shared';
import { z } from 'zod';

/** Query de paginacao: ?page=1&pageSize=20 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGE).meta({
    description: 'Pagina a devolver, a comecar em 1.',
    example: 1,
  }),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE)
    .meta({
      description: `Registos por pagina (maximo ${MAX_PAGE_SIZE}).`,
      example: DEFAULT_PAGE_SIZE,
    }),
});

export const paginationMetaSchema = z
  .object({
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
    hasNext: z.boolean(),
    hasPrevious: z.boolean(),
  })
  .meta({ id: 'PaginationMeta', description: 'Informacao de paginacao de uma lista.' });

/** Envelope uniforme das listas: { data, meta }. */
export function paginatedSchema<T extends z.ZodType>(item: T, id: string) {
  return z
    .object({
      data: z.array(item),
      meta: paginationMetaSchema,
    })
    .meta({ id });
}

export const errorResponseSchema = z
  .object({
    error: z.object({
      code: z.enum(API_ERROR_CODES).meta({ description: 'Codigo estavel do erro.' }),
      message: z.string().meta({ description: 'Mensagem em pt, pronta a mostrar.' }),
      details: z
        .unknown()
        .optional()
        .meta({ description: 'Contexto adicional (ex.: campos invalidos).' }),
      requestId: z.string().optional(),
    }),
  })
  .meta({ id: 'ErrorResponse', description: 'Formato unico de erro da API.' });

const errorContent = { 'application/json': { schema: errorResponseSchema } };

/** Respostas de erro para colar nas definicoes OpenAPI de cada rota. */
export const errorResponses = {
  400: { description: 'Pedido invalido', content: errorContent },
  401: { description: 'Nao autenticado', content: errorContent },
  403: { description: 'Sem permissao', content: errorContent },
  404: { description: 'Nao encontrado', content: errorContent },
  409: { description: 'Conflito', content: errorContent },
  422: { description: 'Dados invalidos', content: errorContent },
  429: { description: 'Demasiados pedidos', content: errorContent },
  500: { description: 'Erro interno', content: errorContent },
  /** Um servico externo (gateway de pagamentos) falhou ou nao respondeu. */
  502: { description: 'Falha no provedor externo', content: errorContent },
} as const;

/** Identificador cuid gerado pelo Prisma. */
export const idSchema = z.string().min(1).meta({ example: 'clz8s6k1h0000qwer1234abcd' });

export const slugSchema = z
  .string()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'O slug so pode ter letras minusculas, numeros e hifens.')
  .meta({ example: 'igreja-exemplo' });
