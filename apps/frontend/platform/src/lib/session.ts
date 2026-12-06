import 'server-only';

/**
 * Quem esta autenticado, do lado do servidor.
 *
 * `getCurrentUser()` e chamado em varios sitios da mesma pagina (cabecalho,
 * botao de compra, formulario de doacao). O `cache()` do React garante uma
 * unica ida a API por pedido, em vez de uma por chamada.
 */
import { cache } from 'react';
import { api, ApiError } from './api';
import { hasSessionCookie } from './session-cookies';
import type { User } from './types';

export const getCurrentUser = cache(async (): Promise<User | null> => {
  // Sem cookie nao ha sequer pedido a fazer: a maioria das visitas ao site
  // publico nao tem sessao, e nao vale a pena gastar uma chamada por cada uma.
  if (!(await hasSessionCookie())) return null;

  try {
    return await api<User>('/v1/auth/me');
  } catch (error) {
    // Sessao expirada ou invalida e tratada como "nao autenticado", nao como
    // erro: um cookie velho esquecido no browser nao pode partir a pagina.
    if (error instanceof ApiError && error.isUnauthenticated) return null;
    throw error;
  }
});

/** O papel desta pessoa numa igreja, ou null se nao pertencer. */
export function roleIn(user: User | null, churchSlug: string): string | null {
  if (!user) return null;
  return user.memberships.find((m) => m.churchSlug === churchSlug)?.role ?? null;
}
