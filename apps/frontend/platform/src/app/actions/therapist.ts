'use server';

/**
 * As accoes de quem atende: estar de servico, assumir uma urgencia, confirmar
 * a hora, abrir e fechar a sessao.
 *
 * Nenhuma delas decide se quem a chama e psicologo -- isso e sempre do
 * backend, que exige um TherapistProfile aprovado. Aqui so se chama a API e se
 * refresca o ecra.
 */
import { revalidatePath } from 'next/cache';
import { api, ApiError } from '@/lib/api';
import { CHURCH_SLUG } from '@/lib/catalog';

export interface TherapistActionState {
  error?: string;
  ok?: boolean;
}

async function chamar(
  caminho: string,
  init: { method: string; body?: unknown },
): Promise<TherapistActionState> {
  try {
    await api(caminho, init as Parameters<typeof api>[1]);
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'Nao foi possivel completar a accao. Tente outra vez.' };
  }

  // A fila e a agenda mudam a cada accao destas, e as duas vivem na mesma
  // pagina: sem isto, quem acabou de assumir um caso continuava a ve-lo na
  // fila de quem ainda nao foi assumido.
  revalidatePath('/psicologo');
  return { ok: true };
}

/** Ligar ou desligar o sinal de "estou de servico" para urgencias. */
export async function setOnDutyAction(
  therapistId: string,
  onDuty: boolean,
): Promise<TherapistActionState> {
  return chamar(`/v1/churches/${CHURCH_SLUG}/therapists/${therapistId}`, {
    method: 'PATCH',
    body: { onDuty },
  });
}

/** Assumir uma urgencia. O primeiro a chegar fica com ela. */
export async function acceptUrgentAction(appointmentId: string): Promise<TherapistActionState> {
  return chamar(`/v1/churches/${CHURCH_SLUG}/appointments/${appointmentId}/accept`, {
    method: 'POST',
  });
}

/** Fechar a hora. E aqui que a sala de video passa a existir. */
export async function confirmAppointmentAction(
  appointmentId: string,
  scheduledFor: string,
): Promise<TherapistActionState> {
  return chamar(`/v1/churches/${CHURCH_SLUG}/appointments/${appointmentId}/confirm`, {
    method: 'POST',
    body: { scheduledFor },
  });
}

/** Abrir a sessao. E o sinal, para o paciente, de que o psicologo ja esta la. */
export async function startSessionAction(appointmentId: string): Promise<TherapistActionState> {
  return chamar(`/v1/churches/${CHURCH_SLUG}/appointments/${appointmentId}/start`, {
    method: 'POST',
  });
}

/** Terminar. A sala deixa de existir -- um nome que sobrevive e uma porta aberta. */
export async function endSessionAction(appointmentId: string): Promise<TherapistActionState> {
  return chamar(`/v1/churches/${CHURCH_SLUG}/appointments/${appointmentId}/end`, {
    method: 'POST',
  });
}

/** Guardar as notas. So o psicologo atribuido -- o backend verifica. */
export async function saveNotesAction(
  appointmentId: string,
  clinicalNotes: string,
): Promise<TherapistActionState> {
  return chamar(`/v1/churches/${CHURCH_SLUG}/appointments/${appointmentId}/notes`, {
    method: 'PUT',
    body: { clinicalNotes },
  });
}
