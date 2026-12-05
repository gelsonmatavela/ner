import { CHURCH_STATUSES, normalizePhone } from '@igreja/shared';
import { z } from 'zod';
import {
  idSchema,
  paginatedSchema,
  paginationQuerySchema,
  slugSchema,
} from '../../http/schemas.js';

/** Telefone mocambicano, guardado sempre em E.164 (+258...). */
const phoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        message: 'Numero de telefone mocambicano invalido (ex.: +258 84 123 4567).',
      });
      return z.NEVER;
    }
    return normalized;
  })
  .meta({ example: '+258841234567' });

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use uma cor em hexadecimal, ex.: #2f7df0')
  .meta({ example: '#2f7df0' });

export const churchSchema = z
  .object({
    id: idSchema,
    slug: slugSchema,
    name: z.string(),
    legalName: z.string().nullable(),
    status: z.enum(CHURCH_STATUSES),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    city: z.string().nullable(),
    province: z.string().nullable(),
    logoUrl: z.string().nullable(),
    primaryColor: z.string(),
    locale: z.string(),
    currency: z.string(),
    timezone: z.string(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Church', description: 'Uma igreja (tenant da plataforma).' });

export const churchListSchema = paginatedSchema(churchSchema, 'ChurchList');

export const createChurchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).meta({ example: 'Igreja Exemplo' }),
    slug: slugSchema.meta({ description: 'Identificador usado no URL publico: /igreja-exemplo' }),
    legalName: z.string().trim().min(2).max(160).optional(),
    email: z.email().optional(),
    phone: phoneSchema.optional(),
    address: z.string().trim().max(240).optional(),
    city: z.string().trim().max(80).optional(),
    province: z.string().trim().max(80).optional(),
    logoUrl: z.url().optional(),
    primaryColor: hexColorSchema.optional(),
    locale: z.string().max(10).optional(),
    currency: z.string().length(3).optional(),
    timezone: z.string().max(60).optional(),
  })
  .meta({ id: 'CreateChurchInput' });

export const listChurchesQuerySchema = paginationQuerySchema.extend({
  q: z
    .string()
    .trim()
    .min(1)
    .optional()
    .meta({ description: 'Pesquisa por nome ou slug.', example: 'exemplo' }),
  status: z.enum(CHURCH_STATUSES).optional(),
});

// O nome e a localizacao do parametro vem do `requestParams.path` no OpenAPI;
// aqui basta o schema de cada campo.
export const churchIdParamSchema = z.object({ churchId: idSchema });

export const churchSlugParamSchema = z.object({ slug: slugSchema });

export type ChurchDto = z.infer<typeof churchSchema>;
export type CreateChurchInput = z.infer<typeof createChurchSchema>;
export type ListChurchesQuery = z.infer<typeof listChurchesQuerySchema>;
