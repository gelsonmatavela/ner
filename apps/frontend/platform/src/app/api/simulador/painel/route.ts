import { connection } from 'next/server';
import { autenticado } from '@/simulador/acesso';
import { listOrders } from '@/simulador/api';
import { CHAMADAS } from '@/simulador/chamadas';
import { garantirDados, PCT_IRMAO } from '@/simulador/seed';
import { confirmacoes, telemoveisOnline, trabalhos } from '@/simulador/store';

/**
 * O painel so mostra o que veio do simulador: pagamentos confirmados pelo
 * *0001# (lidos da API principal), trabalhos e chamadas.
 */
export async function GET(request: Request) {
  await connection();
  if (!autenticado(request)) return Response.json({ error: 'Sessão expirada.' }, { status: 401 });

  try {
    await garantirDados();
    const orders = (await listOrders(100)).filter(
      (order) => order.status === 'CONFIRMED' && order.payment?.providerRef?.includes('-SIM-'),
    );

    const porMeio: Record<string, number> = { MPESA: 0, EMOLA: 0, MKESH: 0 };
    const paraQuem = new Map<string, number>();
    for (const order of orders) {
      const meio = order.payment?.method ?? '';
      porMeio[meio] = (porMeio[meio] ?? 0) + order.totalCents;
      for (const split of order.items.flatMap((item) => item.splits)) {
        paraQuem.set(split.beneficiaryName, (paraQuem.get(split.beneficiaryName) ?? 0) + split.amountCents);
      }
    }

    return Response.json({
      totalCents: orders.reduce((soma, order) => soma + order.totalCents, 0),
      porMeio,
      paraQuem: [...paraQuem]
        .map(([nome, cents]) => ({ nome, cents }))
        .sort((a, b) => b.cents - a.cents),
      pagamentos: orders.map((order) => ({
        referencia: order.reference,
        quando: order.confirmedAt ?? order.createdAt,
        // So ha nome quando a pessoa quis identificar-se.
        quem: order.buyerName,
        // O backend escreve "Dizimo" sem acento.
        oque: order.items.map((item) => (item.description === 'Dizimo' ? 'Dízimo' : item.description)).join(', '),
        tipo: order.source,
        meio: order.payment?.method ?? null,
        valorCents: order.totalCents,
        divisao: order.items.flatMap((item) => item.splits),
      })),
      trabalhos: [...trabalhos()].reverse(),
      pctIrmao: PCT_IRMAO,
      chamadas: CHAMADAS.map(({ id, titulo, hora }) => ({ id, titulo, hora })),
      confirmacoes: confirmacoes(),
      online: telemoveisOnline(),
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'API indisponível.' },
      { status: 502 },
    );
  }
}
