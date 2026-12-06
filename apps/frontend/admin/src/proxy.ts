import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE } from '@/lib/session-cookies';

/**
 * Guarda de rotas do painel.
 *
 * No Next 16 o ficheiro "middleware" passou a chamar-se "proxy".
 *
 * O que isto faz e barato de proposito: so olha para a presenca do cookie.
 * Corre antes de CADA pedido, incluindo os de dados, e perguntar ao backend
 * aqui punha uma ida a API a frente de tudo o que o painel faz.
 *
 * Um cookie presente NAO e uma sessao valida -- pode estar expirado, a conta
 * pode ter perdido o papel. Quem verifica isso a serio e o `requireSession()`
 * de cada pagina, que pergunta ao backend. Isto so evita o pisca-pisca de
 * carregar o painel inteiro para depois saltar para a entrada.
 */
const PUBLICAS = ['/entrar'];

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const temSessao = request.cookies.has(ACCESS_COOKIE);
  const ePublica = PUBLICAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`));

  if (!temSessao && !ePublica) {
    const destino = new URL('/entrar', request.url);
    // Guarda para onde a pessoa ia: depois de entrar volta ao mesmo sitio, em
    // vez de aterrar no dashboard e ter de navegar outra vez.
    if (pathname !== '/') destino.searchParams.set('redirect', `${pathname}${search}`);
    return NextResponse.redirect(destino);
  }

  if (temSessao && ePublica) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
