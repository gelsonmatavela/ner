/**
 * Tokens de sessao (JWT assinados com HS256).
 *
 * Dois tokens, com propositos diferentes:
 *   - ACESSO: curto (15 min), viaja em cada pedido no header Authorization.
 *     Nao e revogavel -- e por isso que e curto.
 *   - RENOVACAO: longo (30 dias), so serve para pedir um novo par. Tem um
 *     `jti` proprio para um dia poder ser revogado sem apagar sessoes boas.
 *
 * Os dois usam segredos DIFERENTES. Se fossem o mesmo, um token de acesso
 * roubado podia ser apresentado como token de renovacao e esticar sozinho a
 * sessao para sempre.
 */
import { randomUUID } from 'node:crypto';
import { jwtVerify, SignJWT, type JWTPayload } from 'jose';
import type { Role } from '@igreja/shared';
import { env, isProduction } from '../config/env.js';
import { unauthenticated } from './errors.js';

const ISSUER = 'igreja-sustentavel';
const AUDIENCE = 'igreja-sustentavel-api';

export type TokenKind = 'access' | 'refresh';

export interface AccessTokenClaims {
  userId: string;
  isSuperAdmin: boolean;
  /** Papel na igreja activa, quando o utilizador pertence a uma. */
  churchId?: string;
  role?: Role;
}

export interface RefreshTokenClaims {
  userId: string;
  /** Identificador desta sessao. Permite revogar uma sem tocar nas outras. */
  sessionId: string;
}

/**
 * Em desenvolvimento, sem JWT_ACCESS_SECRET definido, usa-se um valor fixo
 * para a aplicacao arrancar. Em producao o arranque ja falhou antes de chegar
 * aqui (ver config/env.ts), por isso este caminho nunca e usado a serio.
 */
function secretFor(kind: TokenKind): Uint8Array {
  const value =
    kind === 'access'
      ? (env.JWT_ACCESS_SECRET ?? 'segredo-de-desenvolvimento-para-o-token-de-acesso')
      : (env.JWT_REFRESH_SECRET ?? 'segredo-de-desenvolvimento-para-o-token-de-renovacao');

  if (isProduction && !env.JWT_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET em falta em producao.');
  }

  return new TextEncoder().encode(value);
}

async function sign(
  payload: JWTPayload,
  kind: TokenKind,
  expiresIn: string,
): Promise<string> {
  return new SignJWT({ ...payload, kind })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(expiresIn)
    .sign(secretFor(kind));
}

export function signAccessToken(claims: AccessTokenClaims): Promise<string> {
  return sign({ ...claims, sub: claims.userId }, 'access', env.JWT_ACCESS_TTL);
}

export function signRefreshToken(userId: string, sessionId = randomUUID()): Promise<string> {
  return sign({ sub: userId, userId, sessionId }, 'refresh', env.JWT_REFRESH_TTL);
}

async function verify<T>(token: string, kind: TokenKind): Promise<T> {
  try {
    const { payload } = await jwtVerify(token, secretFor(kind), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    // Sem esta verificacao, o `kind` seria so decoracao: bastaria apresentar
    // um token no sitio do outro para contornar a separacao de propositos.
    if (payload['kind'] !== kind) {
      throw unauthenticated('Token do tipo errado.');
    }

    return payload as T;
  } catch (error) {
    // A mensagem e sempre a mesma, venha de assinatura invalida, expiracao ou
    // emissor errado: distinguir ajudaria a adivinhar.
    if (error instanceof Error && error.name === 'JWTExpired') {
      throw unauthenticated('A sessao expirou. Entre outra vez.');
    }
    throw unauthenticated('Sessao invalida. Entre outra vez.');
  }
}

export function verifyAccessToken(token: string): Promise<AccessTokenClaims & JWTPayload> {
  return verify<AccessTokenClaims & JWTPayload>(token, 'access');
}

export function verifyRefreshToken(token: string): Promise<RefreshTokenClaims & JWTPayload> {
  return verify<RefreshTokenClaims & JWTPayload>(token, 'refresh');
}

/** Le o token do header `Authorization: Bearer <token>`. */
export function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim() || null;
}
