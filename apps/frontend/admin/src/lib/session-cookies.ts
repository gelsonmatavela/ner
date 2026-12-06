import 'server-only';

/**
 * Cookies da sessao do painel.
 *
 * Os tokens ficam em cookies `httpOnly`: o JavaScript da pagina nunca lhes
 * toca. Num painel que ve o dinheiro todo da igreja isto conta a dobrar -- um
 * token de tesoureiro no `localStorage` seria legivel por qualquer XSS.
 *
 * OS NOMES SAO DIFERENTES DOS DA PLATFORM DE PROPOSITO.
 *
 * Em desenvolvimento a Platform corre em localhost:3010 e o painel em
 * localhost:3020, e os cookies NAO sao isolados por porta -- `localhost` e um
 * unico host para o browser. Com nomes iguais, entrar no painel substituia a
 * sessao aberta no site (e ao contrario), e a dado ponto alguem ia jurar que
 * "o site faz logout sozinho". Nomes distintos resolvem isso e nao custam
 * nada em producao, onde ja sao dominios diferentes.
 */
import { cookies } from 'next/headers';

export const ACCESS_COOKIE = 'ner_admin_sessao';
export const REFRESH_COOKIE = 'ner_admin_renovar';

const PRODUCAO = process.env.NODE_ENV === 'production';

/** 30 dias: o mesmo que o token de renovacao dura no backend. */
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;
/**
 * O cookie de acesso dura mais do que o token que guarda (15 min) de
 * proposito: assim o `api()` consegue ler o token expirado, perceber que
 * expirou e renova-lo, em vez de atirar para o ecra de entrada a meio de uma
 * liquidacao.
 */
const ACCESS_MAX_AGE = REFRESH_MAX_AGE;

const BASE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: PRODUCAO,
  path: '/',
};

export async function writeSessionCookies(tokens: {
  accessToken: string;
  refreshToken: string;
}): Promise<void> {
  const store = await cookies();
  store.set(ACCESS_COOKIE, tokens.accessToken, { ...BASE, maxAge: ACCESS_MAX_AGE });
  store.set(REFRESH_COOKIE, tokens.refreshToken, { ...BASE, maxAge: REFRESH_MAX_AGE });
}

/**
 * Termina a sessao apagando os cookies.
 *
 * Os tokens JWT continuam validos ate expirarem -- nao ha lista de revogacao.
 * Esta escrito aqui para ninguem assumir uma garantia que nao existe: se um
 * token de tesoureiro tiver sido copiado, sair do painel nao o invalida.
 */
export async function clearSessionCookies(): Promise<void> {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}

export async function hasSessionCookie(): Promise<boolean> {
  const store = await cookies();
  return store.has(ACCESS_COOKIE);
}
