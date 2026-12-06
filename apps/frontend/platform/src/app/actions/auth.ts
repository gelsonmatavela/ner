'use server';

/**
 * Entrar, criar conta e sair.
 *
 * Server Actions e nao Route Handlers: o formulario funciona sem JavaScript, a
 * palavra-passe nunca passa pelo bundle do browser e os cookies httpOnly sao
 * escritos aqui, onde o Next deixa.
 */
import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { CHURCH_SLUG } from '@/lib/catalog';
import { clearSessionCookies, writeSessionCookies } from '@/lib/session-cookies';
import type { Session } from '@/lib/types';

/** Estado devolvido ao formulario pelo `useActionState`. */
export interface AuthState {
  error?: string;
  /** Erros por campo, para marcar o input certo. */
  fields?: Record<string, string>;
}

/**
 * Valida o destino do redireccionamento.
 *
 * So caminhos internos. Sem isto, `?redirect=https://outro-sitio.mz` levava
 * quem acabou de entrar para fora, numa pagina que podia imitar a nossa e
 * pedir a palavra-passe outra vez.
 */
function safeRedirect(value: FormDataEntryValue | null): string {
  const destino = typeof value === 'string' ? value : '';
  if (!destino.startsWith('/') || destino.startsWith('//')) return '/';
  return destino;
}

function readText(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

/** Traduz os erros do backend para o campo a que pertencem. */
function toFieldErrors(error: ApiError): Record<string, string> | undefined {
  const details = error.details;

  if (Array.isArray(details)) {
    const fields: Record<string, string> = {};
    for (const issue of details as { path?: string; message?: string }[]) {
      const path = issue.path?.replace(/^body\./, '');
      if (path && issue.message) fields[path] = issue.message;
    }
    return Object.keys(fields).length > 0 ? fields : undefined;
  }

  if (details && typeof details === 'object' && 'field' in details) {
    const field = (details as { field?: string }).field;
    if (field) return { [field]: error.message };
  }

  return undefined;
}

export async function loginAction(_state: AuthState, form: FormData): Promise<AuthState> {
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
    if (error instanceof ApiError) {
      return {
        error: error.message,
        ...(toFieldErrors(error) ? { fields: toFieldErrors(error) } : {}),
      };
    }
    return { error: 'Nao foi possivel entrar. Tente outra vez dentro de instantes.' };
  }

  await writeSessionCookies(session);

  /*
   * Um psicologo entra para trabalhar: vai directo a sua area.
   *
   * So quando nao pediu outro destino. Quem clicou em "entrar para marcar" a
   * partir de um artigo ou de um perfil tem de voltar para onde estava --
   * mandar essa pessoa para a area de atendimento era perder-lhe o caminho.
   */
  const paraOnde = destino === '/' && ehPsicologo(session.user) ? '/psicologo' : destino;

  // Fora do try: o `redirect()` do Next funciona lancando uma excepcao, que
  // um catch a volta engoliria -- e a pessoa ficava parada no formulario.
  redirect(paraOnde);
}

/**
 * Tem papel de psicologo nesta igreja?
 *
 * E so para escolher a pagina de destino. O direito de atender nao vem daqui
 * -- vem de ter um TherapistProfile aprovado, e quem o verifica e o backend.
 */
function ehPsicologo(user: { memberships: { churchSlug: string; role: string }[] }): boolean {
  return user.memberships.some((m) => m.churchSlug === CHURCH_SLUG && m.role === 'THERAPIST');
}

export async function registerAction(_state: AuthState, form: FormData): Promise<AuthState> {
  const name = readText(form, 'name');
  const email = readText(form, 'email');
  const password = readText(form, 'password');
  const phone = readText(form, 'phone');
  const destino = safeRedirect(form.get('redirect'));

  if (!name || !email || !password) {
    return { error: 'Preencha o nome, o email e a palavra-passe.' };
  }
  if (password.length < 8) {
    return {
      error: 'A palavra-passe tem de ter pelo menos 8 caracteres.',
      fields: { password: 'Pelo menos 8 caracteres.' },
    };
  }

  let session: Session;
  try {
    session = await api<Session>('/v1/auth/register', {
      method: 'POST',
      body: {
        name,
        email,
        password,
        ...(phone ? { phone } : {}),
        // Quem cria conta pelo site fica membro desta igreja.
        churchSlug: process.env.NEXT_PUBLIC_CHURCH_SLUG ?? 'ner',
      },
      auth: false,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        error: error.message,
        ...(toFieldErrors(error) ? { fields: toFieldErrors(error) } : {}),
      };
    }
    return { error: 'Nao foi possivel criar a conta. Tente outra vez dentro de instantes.' };
  }

  await writeSessionCookies(session);
  redirect(destino);
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookies();
  redirect('/');
}
