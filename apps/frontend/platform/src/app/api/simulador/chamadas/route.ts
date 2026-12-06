import { chamadaAleatoria, proximaChamada, responder } from '@/simulador/chamadas';

const telefone = (valor: unknown) => String(valor ?? '').replace(/\D/g, '');

/**
 * O telemovel pergunta se ha chamada a tocar para ele. Com ?aleatoria=1 (o
 * duplo clique no ecra) toca ja uma qualquer, diferente de ?anterior.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const phone = telefone(query.get('phone'));
  if (phone.length < 9) return Response.json({ chamada: null });
  if (query.get('aleatoria')) {
    return Response.json({ chamada: chamadaAleatoria(query.get('anterior') ?? undefined) });
  }
  return Response.json({ chamada: proximaChamada(phone) });
}

/** Tecla premida durante a chamada (ou o PIN, como "PIN:1234"). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return Response.json(
    await responder(telefone(body.phone), String(body.chamadaId ?? ''), String(body.tecla ?? '')),
  );
}
