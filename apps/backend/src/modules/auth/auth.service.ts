/**
 * Contas e sessoes.
 *
 * Tres regras que este ficheiro existe para garantir:
 *
 *  1. Um login falhado NUNCA diz porque falhou. Email desconhecido e palavra-
 *     passe errada dao a mesma resposta e demoram o mesmo tempo.
 *  2. A palavra-passe nunca sai daqui. Nenhum DTO a carrega, nem sequer o
 *     hash.
 *  3. O papel na igreja vem sempre da base de dados, nunca do que o cliente
 *     afirma ser.
 */
import { normalizePhone } from '@igreja/shared';
import { badRequest, conflict, notFound, unauthenticated } from '../../lib/errors.js';
import { burnPasswordTime, hashPassword, verifyPassword } from '../../lib/password.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../lib/tokens.js';
import { env } from '../../config/env.js';
import type { UserWithMemberships } from './auth.repository.js';
import { authRepository } from './auth.repository.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  SessionDto,
  UpdateProfileInput,
  UserDto,
} from './auth.schemas.js';

/** "15m" -> 900. Serve so para o cliente saber quando renovar. */
function ttlToSeconds(ttl: string): number {
  const match = /^(\d+)\s*([smhd])$/.exec(ttl.trim());
  if (!match) return 900;

  const value = Number(match[1]);
  const unit = match[2] as 's' | 'm' | 'h' | 'd';
  const multiplier = { s: 1, m: 60, h: 3600, d: 86_400 }[unit];
  return value * multiplier;
}

export function toUserDto(user: UserWithMemberships): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isSuperAdmin: user.isSuperAdmin,
    memberships: user.memberships.map((membership) => ({
      churchId: membership.churchId,
      churchSlug: membership.church.slug,
      churchName: membership.church.name,
      role: membership.role,
    })),
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Abre a sessao: um token de acesso curto e um de renovacao longo.
 *
 * A igreja activa e a primeira a que o utilizador pertence. Quem pertence a
 * varias muda de igreja pelo `:churchId` da rota, que e sempre reverificado
 * contra a base de dados.
 */
async function buildSession(user: UserWithMemberships): Promise<SessionDto> {
  const primary = user.memberships[0];

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({
      userId: user.id,
      isSuperAdmin: user.isSuperAdmin,
      ...(primary ? { churchId: primary.churchId, role: primary.role } : {}),
    }),
    signRefreshToken(user.id),
  ]);

  return {
    user: toUserDto(user),
    accessToken,
    refreshToken,
    expiresInSeconds: ttlToSeconds(env.JWT_ACCESS_TTL),
  };
}

// --------------------------------------------------------------------- registo

export async function register(input: RegisterInput): Promise<SessionDto> {
  const existing = await authRepository.findByEmail(input.email);
  if (existing) {
    // Aqui o conflito e assumido de proposito: sem ele, a pessoa tenta criar
    // conta, falha sem perceber porque, e desiste. O risco de revelar que o
    // email existe e o preco de um registo que se percebe.
    throw conflict('Ja existe uma conta com este email. Experimente entrar.', {
      field: 'email',
    });
  }

  let phone: string | null = null;
  if (input.phone) {
    phone = normalizePhone(input.phone);
    if (!phone) {
      throw badRequest('Numero de telemovel invalido. Use um numero mocambicano, ex.: 84 123 4567.', {
        field: 'phone',
      });
    }

    const phoneTaken = await authRepository.findByPhone(phone);
    if (phoneTaken) {
      throw conflict('Ja existe uma conta com este telemovel.', { field: 'phone' });
    }
  }

  let churchId: string | null = null;
  if (input.churchSlug) {
    const church = await authRepository.findChurchBySlug(input.churchSlug);
    if (!church) throw notFound('Igreja', 'Igreja nao encontrada.');
    churchId = church.id;
  }

  const user = await authRepository.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    ...(phone ? { phone } : {}),
    // Entra como MEMBER. Qualquer cargo acima disso e dado pela igreja.
    ...(churchId
      ? { memberships: { create: { church: { connect: { id: churchId } }, role: 'MEMBER' } } }
      : {}),
  });

  return buildSession(user);
}

// ----------------------------------------------------------------------- login

const CREDENCIAIS_ERRADAS = 'Email ou palavra-passe errados.';

export async function login(input: LoginInput): Promise<SessionDto> {
  const user = await authRepository.findByEmail(input.email);

  if (!user) {
    // Gasta o mesmo tempo que uma verificacao a serio. Sem isto, a diferenca
    // de duracao entre "email desconhecido" e "palavra-passe errada" dizia a
    // quem tenta quais os emails registados.
    await burnPasswordTime();
    throw unauthenticated(CREDENCIAIS_ERRADAS);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw unauthenticated(CREDENCIAIS_ERRADAS);

  if (user.status === 'BLOCKED') {
    throw unauthenticated('Esta conta esta bloqueada. Fale com a secretaria.');
  }

  await authRepository.touchLastLogin(user.id);
  return buildSession(user);
}

// -------------------------------------------------------------------- renovacao

export async function refresh(refreshToken: string): Promise<SessionDto> {
  const claims = await verifyRefreshToken(refreshToken);

  const user = await authRepository.findById(claims.userId);
  if (!user || user.status === 'BLOCKED') {
    throw unauthenticated('Sessao invalida. Entre outra vez.');
  }

  // Um par novo de cada vez: o token de renovacao anterior continua valido
  // ate expirar. Invalida-lo exigiria guardar sessoes na base de dados --
  // fica para quando houver "terminar sessao em todos os dispositivos".
  return buildSession(user);
}

// ------------------------------------------------------------------------ perfil

export async function getProfile(userId: string): Promise<UserDto> {
  const user = await authRepository.findById(userId);
  if (!user) throw notFound('Utilizador', 'Conta nao encontrada.');
  return toUserDto(user);
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<UserDto> {
  const data: Parameters<typeof authRepository.update>[1] = {};

  if (input.name !== undefined) data.name = input.name;

  if (input.phone !== undefined) {
    if (input.phone === null) {
      data.phone = null;
    } else {
      const phone = normalizePhone(input.phone);
      if (!phone) {
        throw badRequest('Numero de telemovel invalido.', { field: 'phone' });
      }

      const taken = await authRepository.findByPhone(phone);
      if (taken && taken.id !== userId) {
        throw conflict('Ja existe uma conta com este telemovel.', { field: 'phone' });
      }
      data.phone = phone;
    }
  }

  const user = await authRepository.update(userId, data);
  return toUserDto(user);
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
): Promise<{ changed: true }> {
  const row = await authRepository.findPasswordHash(userId);
  if (!row) throw notFound('Utilizador', 'Conta nao encontrada.');

  const valid = await verifyPassword(input.currentPassword, row.passwordHash);
  if (!valid) throw unauthenticated('A palavra-passe actual esta errada.');

  await authRepository.update(userId, { passwordHash: await hashPassword(input.newPassword) });
  return { changed: true };
}
