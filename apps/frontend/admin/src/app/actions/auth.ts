'use server';

/**
 * Entrar e sair do painel.
 *
 * Server Actions e nao Route Handlers: o formulario funciona sem JavaScript, a
 * palavra-passe nunca passa pelo bundle do browser e os cookies httpOnly sao
 * escritos aqui, onde o Next deixa.
 */
import { redirect } from 'next/navigation';
import { hasAtLeastRole } from '@igreja/shared';
import { api, ApiError } from '@/lib/api';
import { CHURCH_SLUG } from '@/lib/church';
import { MIN_ROLE } from '@/lib/session';
import { clearSessionCookies, writeSessionCookies } from '@/lib/session-cookies';
import type { Session } from '@/lib/types';
import { readText } from '@/lib/utils';

export interface LoginState {
  error?: string;
}

/**
 * So caminhos internos. Sem isto, `?redirect=https://outro-sitio.mz` levava
 * quem acabou de entrar para fora, para uma pagina que podia imitar esta e
 * pedir a palavra-passe outra vez.
 */
function safeRedirect(value: FormDataEntryValue | null): string {
  const destino = typeof value === 'string' ? value : '';
  if (!destino.startsWith('/') || destino.startsWith('//')) return '/';
  return destino;
}

export async function loginAction(_state: LoginState, form: FormData): Promise<LoginState> {
  const email = readText(form, 'email');
  const password = readText(form, 'password');
  const destino = safeRedirect(form.get('redirect'));

  if (!email || !password) {
    return { error: 'Escreva o email e a palavra-passe.' };
  }

  let session: Session;
  try {
    session = await api<Session>('/v1/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'Nao foi possivel entrar. Tente outra vez dentro de instantes.' };
  }

  /*
   * A conta existe, mas serve para este painel?
   *
   * Verificado ANTES de gravar os cookies, de proposito. Um membro que entre
   * aqui com a conta do site ficaria com sessao aberta num painel que lhe
   * responde 403 em todos os ecras -- e, pior, o `proxy.ts` passaria a
   * reencaminha-lo de `/entrar` para `/`, sem forma de voltar a tentar com
   * outra conta. Melhor nao abrir a sessao e dizer porque.
   */
  const papel = session.user.memberships.find((m) => m.churchSlug === CHURCH_SLUG)?.role;
  if (!papel || !hasAtLeastRole(papel, MIN_ROLE)) {
    return {
      error: 'Esta conta nao tem acesso ao painel de gestao. Fale com a administracao da igreja.',
    };
  }

  await writeSessionCookies(session);

  // Fora do try: o `redirect()` do Next funciona lancando uma excepcao, que um
  // catch a volta engoliria -- e a pessoa ficava parada no formulario.
  redirect(destino);
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookies();
  redirect('/entrar');
}
