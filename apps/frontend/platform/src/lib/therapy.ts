import 'server-only';

/**
 * Leitura da seccao de terapia.
 *
 * Sem cache, pela mesma razao do catalogo e por uma a mais: `onDuty` diz se o
 * psicologo esta de servico NESTE momento. Um sinal verde com cinco minutos de
 * atraso manda alguem em crise esperar por quem ja fechou o portatil.
 */
import { api, ApiError, publicApi } from './api';
import { CHURCH_SLUG } from './catalog';
import type { Appointment, MyTherapist, Paginated, Therapist, UrgentQueueItem } from './types';

export interface TherapistFilters {
  specialty?: string;
  language?: string;
  onDuty?: boolean;
}

export async function listTherapists(filtros: TherapistFilters = {}): Promise<Therapist[]> {
  const params = new URLSearchParams({ pageSize: '100' });
  if (filtros.specialty) params.set('specialty', filtros.specialty);
  if (filtros.language) params.set('language', filtros.language);
  if (filtros.onDuty) params.set('onDuty', 'true');

  const page = await publicApi<Paginated<Therapist>>(
    `/v1/churches/${CHURCH_SLUG}/therapists?${params.toString()}`,
  );
  return page.data;
}

/**
 * Lista vazia quando a API nao responde.
 *
 * Mesmo criterio do catalogo: a pagina continua de pe a explicar que a igreja
 * tem acompanhamento psicologico, mesmo que a lista nao carregue. O que nao
 * pode e desaparecer a pagina toda -- quem chega aqui, chega por um motivo.
 */
export async function listTherapistsSafe(filtros: TherapistFilters = {}): Promise<Therapist[]> {
  try {
    return await listTherapists(filtros);
  } catch {
    return [];
  }
}

/** Devolve null quando nao existe, para a pagina chamar `notFound()`. */
export async function getTherapist(therapistId: string): Promise<Therapist | null> {
  try {
    return await publicApi<Therapist>(
      `/v1/churches/${CHURCH_SLUG}/therapists/${encodeURIComponent(therapistId)}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}

/** As especialidades que existem de facto, para montar os filtros. */
export function collectSpecialties(psicologos: Therapist[]): string[] {
  return [...new Set(psicologos.flatMap((p) => p.specialties))].sort((a, b) =>
    a.localeCompare(b, 'pt'),
  );
}

const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'] as const;

/** "Terca, 14:00 — 18:00". Hora de Maputo, que e a hora do atendimento. */
export function formatWindow(janela: {
  weekday: number;
  startMinute: number;
  endMinute: number;
}): string {
  const dia = DIAS[janela.weekday] ?? '';
  return `${dia}, ${formatMinute(janela.startMinute)} — ${formatMinute(janela.endMinute)}`;
}

function formatMinute(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return `${String(horas).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
}

/**
 * O meu perfil de psicologo, se tiver um.
 *
 * Devolve null para quem nao atende -- que e a maioria de quem entra no site.
 * Nao ter perfil nao e um erro, e por isso nao se trata como tal.
 */
export async function getMyTherapistProfile(): Promise<MyTherapist | null> {
  try {
    return await api<MyTherapist | null>(`/v1/churches/${CHURCH_SLUG}/therapy/me`);
  } catch (error) {
    // Sessao expirada ou sem permissao: para este ecra, e o mesmo que nao ser
    // psicologo. Quem precisar de entrar e mandado pela pagina, nao por aqui.
    if (error instanceof ApiError && (error.isUnauthenticated || error.status === 403)) return null;
    throw error;
  }
}

/** A fila de urgencias por assumir. So responde a psicologos aprovados. */
export async function listUrgentQueue(): Promise<UrgentQueueItem[]> {
  return api<UrgentQueueItem[]>(`/v1/churches/${CHURCH_SLUG}/therapy/queue`);
}

/** A agenda de quem atende. */
export async function listAgenda(): Promise<Appointment[]> {
  const page = await api<Paginated<Appointment>>(
    `/v1/churches/${CHURCH_SLUG}/therapy/agenda?pageSize=100`,
  );
  return page.data;
}
