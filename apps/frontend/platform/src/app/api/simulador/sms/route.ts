import { marcarLida, smsDe } from '@/simulador/store';

export async function GET(request: Request) {
  const phone = new URL(request.url).searchParams.get('phone')?.replace(/\D/g, '') ?? '';
  const data = smsDe(phone);
  return Response.json({ data, unread: data.filter((sms) => !sms.read).length });
}

/** Marca uma mensagem como lida. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { phone?: string; id?: number };
  marcarLida(String(body.phone ?? '').replace(/\D/g, ''), Number(body.id));
  return Response.json({ ok: true });
}
