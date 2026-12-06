import 'server-only';

/**
 * Quem esta autenticado e o que lhe e permitido ver, do lado do servidor.
 *
 * Regra que atravessa o ficheiro: o que esta aqui decide o que se MOSTRA.
 * Quem decide o que se PODE fazer e o backend, em cada rota. Esconder um menu
 * e cortesia; a barreira esta do outro lado.
 */
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { hasAtLeastRole, type Role } from '@igreja/shared';
import { api, ApiError } from './api';
import { CHURCH_SLUG } from './church';
import { hasSessionCookie } from './session-cookies';
import type { User } from './types';

/**
 * O papel minimo para entrar no painel.
 *
 * TREASURER e nao LEADER porque hoje tudo o que o painel mostra e dinheiro:
 * receitas, encomendas, saldos e liquidacoes. Um lider ou um pastor entrariam
 * num painel onde todos os ecras lhes dariam 403 -- mais vale dizer-lhes a
 * porta que deixa-los la dentro sem nada.
 *
 * Quando houver membros, eventos ou conteudo aqui dentro, este minimo desce e
 * a guarda passa a ser por seccao (ver NAV em `src/config/navigation.ts`).
 */
export const MIN_ROLE: Role = 'TREASURER';

export const getCurrentUser = cache(async (): Promise<User | null> => {
  // Sem cookie nao ha sequer pedido a fazer.
  if (!(await hasSessionCookie())) return null;

  try {
    return await api<User>('/v1/auth/me');
  } catch (error) {
    // Sessao expirada ou invalida e tratada como "nao autenticado", nao como
    // erro: um cookie velho esquecido no browser nao pode partir o painel.
    if (error instanceof ApiError && error.isUnauthenticated) return null;
    throw error;
  }
});

/** O papel desta pessoa na igreja do painel, ou null se nao pertencer. */
export function roleOf(user: User | null): Role | null {
  if (!user) return null;
  return user.memberships.find((m) => m.churchSlug === CHURCH_SLUG)?.role ?? null;
}

export function can(user: User | null, required: Role): boolean {
  const role = roleOf(user);
  return role !== null && hasAtLeastRole(role, required);
}

/**
 * A sessao do painel, ou um desvio para a entrada.
 *
 * Todas as paginas comecam por aqui. O `proxy.ts` ja barra quem nao tem
 * cookie, mas um cookie nao e uma sessao: pode estar expirado, a pessoa pode
 * ter perdido o papel, ou pode ser de uma conta de outra igreja. Quem garante
 * isso e esta funcao, que pergunta ao backend.
 */
export async function requireSession(required: Role = MIN_ROLE): Promise<{
  user: User;
  role: Role;
}> {
  const user = await getCurrentUser();
  if (!user) redirect('/entrar');

  const role = roleOf(user);
  if (!role || !hasAtLeastRole(role, required)) redirect('/sem-acesso');

  return { user, role };
}
