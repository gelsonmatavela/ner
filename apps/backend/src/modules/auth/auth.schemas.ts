import { ROLES } from '@igreja/shared';
import { z } from 'zod';
import { idSchema } from '../../http/schemas.js';

/**
 * Schemas da conta.
 *
 * A palavra-passe tem minimo de 8 caracteres e nao exige maiusculas nem
 * simbolos de proposito: as regras de composicao empurram as pessoas para
 * "Senha123!" e nao tornam nada mais seguro. O comprimento e que conta.
 */

const passwordSchema = z
  .string()
  .min(8, 'A palavra-passe tem de ter pelo menos 8 caracteres.')
  // O scrypt processa a entrada toda; sem limite, uma palavra-passe de 1 MB
  // seria um pedido caro de propósito.
  .max(200, 'A palavra-passe e demasiado longa.');

const emailSchema = z
  .email('Escreva um email valido.')
  .trim()
  .toLowerCase()
  .max(160)
  .meta({ example: 'maria@exemplo.mz' });

/** Aceita as formas que as pessoas escrevem; e normalizado no servico. */
const phoneSchema = z
  .string()
  .trim()
  .min(9)
  .max(20)
  .meta({ example: '84 123 4567', description: 'Numero mocambicano, com ou sem +258.' });

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Diga como se chama.').max(120),
    email: emailSchema,
    password: passwordSchema,
    /** Opcional: so faz falta para pagar por carteira movel. */
    phone: phoneSchema.optional(),
    /** Igreja a que se quer juntar. Cria a Membership como MEMBER. */
    churchSlug: z.string().trim().min(2).max(60).optional(),
  })
  .meta({ id: 'RegisterInput' });

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Escreva a palavra-passe.').max(200),
  })
  .meta({ id: 'LoginInput' });

export const refreshSchema = z
  .object({ refreshToken: z.string().min(10) })
  .meta({ id: 'RefreshInput' });

export const membershipSchema = z
  .object({
    churchId: idSchema,
    churchSlug: z.string(),
    churchName: z.string(),
    role: z.enum(ROLES),
  })
  .meta({ id: 'Membership' });

export const userSchema = z
  .object({
    id: idSchema,
    name: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    isSuperAdmin: z.boolean(),
    memberships: z.array(membershipSchema),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User', description: 'Quem esta autenticado.' });

export const sessionSchema = z
  .object({
    user: userSchema,
    accessToken: z.string().meta({
      description: 'Enviar em `Authorization: Bearer <token>`. Dura 15 minutos.',
    }),
    refreshToken: z.string().meta({
      description:
        'Guardar num cookie httpOnly do lado do servidor. Serve so para pedir um novo par.',
    }),
    expiresInSeconds: z.number().int(),
  })
  .meta({ id: 'Session', description: 'Sessao aberta: quem e, e com que tokens.' });

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    phone: phoneSchema.nullable().optional(),
  })
  .meta({ id: 'UpdateProfileInput' });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: passwordSchema,
  })
  .meta({ id: 'ChangePasswordInput' });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type SessionDto = z.infer<typeof sessionSchema>;
export type UserDto = z.infer<typeof userSchema>;
