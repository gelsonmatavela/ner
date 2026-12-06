import { cookieDeSessao, credenciaisValidas } from '@/simulador/acesso';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string; senha?: string };
  if (!credenciaisValidas(String(body.email ?? ''), String(body.senha ?? ''))) {
    return Response.json({ error: 'Email ou senha incorrectos.' }, { status: 401 });
  }
  return Response.json({ ok: true }, { headers: { 'set-cookie': cookieDeSessao(request) } });
}
