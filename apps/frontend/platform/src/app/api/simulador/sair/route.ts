import { cookieDeSaida } from '@/simulador/acesso';

export async function POST() {
  return Response.json({ ok: true }, { headers: { 'set-cookie': cookieDeSaida } });
}
