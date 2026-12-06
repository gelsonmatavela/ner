import 'server-only';

/**
 * Cookies da sessao.
 *
 * Os tokens ficam em cookies `httpOnly`: o JavaScript da pagina nunca lhes
 * toca. Um XSS que consiga correr codigo no browser continua a nao conseguir
 * LER o token e leva-lo para outro lado -- que e a diferenca entre uma sessao
 * comprometida naquele separador e uma conta comprometida para sempre.
 *
 * Por isso e que o token nao vai para o `localStorage`, que e o caminho mais
 * facil e o unico que o XSS consegue ler.
 */
import { cookies } from 'next/headers';

export const ACCESS_COOKIE = 'ner_sessao';
export const REFRESH_COOKIE = 'ner_renovar';

const PRODUCAO = process.env.NODE_ENV === 'production';

/** 30 dias: o mesmo que o token de renovacao dura no backend. */
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;
/**
 * O cookie de acesso dura mais do que o token que guarda (15 min) de
 * proposito: assim o `api()` consegue ler o token expirado, perceber que
 * expirou e renova-lo, em vez de ver a sessao desaparecer sem explicacao.
 */
const ACCESS_MAX_AGE = REFRESH_MAX_AGE;

const BASE = {
  httpOnly: true,
  // `lax` deixa o cookie seguir numa navegacao normal vinda de fora (o
  // redireccionamento do NetShop depois do pagamento com cartao, por exemplo)
  // e bloqueia-o nos pedidos cruzados que contam para CSRF.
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
 * Para o utilizador o efeito e o esperado; para quem ja tivesse copiado o
 * token, nao. E o compromisso de uma sessao sem estado, e esta escrito aqui
 * para ninguem assumir uma garantia que nao existe.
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
