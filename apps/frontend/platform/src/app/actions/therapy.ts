'use server';

/**
 * Marcar uma conversa com um psicologo.
 *
 * Vale aqui a mesma regra do resto do dinheiro: O PRECO NUNCA VEM DO
 * FORMULARIO. Vai o id do psicologo e a hora; o valor e o do perfil dele,
 * decidido pelo backend. Um campo de preco escondido num formulario e um campo
 * editavel por quem quiser.
 */
import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { getCurrentUser } from '@/lib/session';
import type { Appointment } from '@/lib/types';

const CHURCH = process.env.NEXT_PUBLIC_CHURCH_SLUG ?? 'ner';

export interface BookingState {
  error?: string;
  fields?: Record<string, string>;
}

function readText(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Marcacao com hora combinada.
 *
 * O que acontece a seguir depende do preco:
 *   paga      -> segue para o ecra de pagamento, que ja existe
 *   gratuita  -> fica marcada na hora, e vai direita a area da conta
 */
export async function bookAppointmentAction(
  _state: BookingState,
  form: FormData,
): Promise<BookingState> {
  const therapistId = readText(form, 'therapistId');
  const data = readText(form, 'date');
  const hora = readText(form, 'time');
  const reason = readText(form, 'reason');

  if (!therapistId) return { error: 'Psicologo nao identificado.' };
  if (!data) return { error: 'Escolha o dia.', fields: { date: 'Obrigatorio.' } };
  if (!hora) return { error: 'Escolha a hora.', fields: { time: 'Obrigatorio.' } };

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/entrar?redirect=${encodeURIComponent(`/terapia/${therapistId}/marcar`)}`);
  }

  // O browser envia a hora LOCAL de quem marca. A consulta acontece na Beira,
  // por isso interpreta-se em Africa/Maputo (+02:00) e nao no fuso do
  // telemovel -- alguem a marcar de Lisboa escolheria uma hora errada.
  const quando = `${data}T${hora}:00+02:00`;

  let marcacao: Appointment;
  try {
    marcacao = await api<Appointment>(`/v1/churches/${CHURCH}/appointments`, {
      method: 'POST',
      body: {
        kind: 'SCHEDULED',
        therapistId,
        scheduledFor: new Date(quando).toISOString(),
        ...(reason ? { reason } : {}),
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'Nao foi possivel marcar. Tente outra vez.' };
  }

  if (marcacao.orderId) redirect(`/pagamento/${marcacao.orderId}`);
  redirect('/conta');
}

/**
 * Pedido urgente: sem psicologo e sem hora.
 *
 * Nao cobra nada, mesmo quando os psicologos cobram. Quem esta em crise nao
 * passa por caixa -- e uma decisao do backend, nao deste ecra.
 */
export async function requestUrgentAction(
  _state: BookingState,
  form: FormData,
): Promise<BookingState> {
  const reason = readText(form, 'reason');

  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?redirect=${encodeURIComponent('/terapia')}`);

  try {
    await api<Appointment>(`/v1/churches/${CHURCH}/appointments`, {
      method: 'POST',
      body: { kind: 'URGENT', ...(reason ? { reason } : {}) },
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'Nao foi possivel enviar o pedido. Tente outra vez.' };
  }

  redirect('/conta');
}
