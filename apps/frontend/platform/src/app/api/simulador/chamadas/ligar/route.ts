import { autenticado } from '@/simulador/acesso';
import { CHAMADAS } from '@/simulador/chamadas';
import { novaLigacao, telemoveisOnline } from '@/simulador/store';

/** "Ligar agora" do painel: toca ja num telemovel, ou em todos os abertos. */
export async function POST(request: Request) {
  if (!autenticado(request)) return Response.json({ error: 'Sessão expirada.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { chamadaId?: string; para?: string };
  if (!CHAMADAS.some((c) => c.id === body.chamadaId)) {
    return Response.json({ error: 'Chamada desconhecida.' }, { status: 400 });
  }
  const para = String(body.para ?? '').replace(/\D/g, '') || null;
  novaLigacao(body.chamadaId!, para);
  return Response.json({ ok: true, alvos: para ? [para] : telemoveisOnline() });
}
