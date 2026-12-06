import { connection } from 'next/server';
import { autenticado } from '@/simulador/acesso';
import { pagina } from '@/simulador/paginas';

export async function GET(request: Request) {
  await connection();
  if (!autenticado(request)) return Response.redirect(new URL('/simulador/entrar', request.url), 303);
  return pagina('painel');
}
