import type { Rede } from '@/simulador/api';
import { ussd } from '@/simulador/ussd';

const REDES: Rede[] = ['MPESA', 'EMOLA', 'MKESH'];

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = String(body.sessionId ?? '');
  const phone = String(body.phone ?? '').replace(/\D/g, '');
  const rede = REDES.includes(body.rede as Rede) ? (body.rede as Rede) : 'MPESA';
  if (!sessionId || phone.length < 9) {
    return Response.json({ text: 'Cartão SIM inválido.', end: true }, { status: 400 });
  }
  return Response.json(await ussd({ sessionId, phone, rede, text: String(body.text ?? '') }));
}
