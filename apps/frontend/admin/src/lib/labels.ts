/**
 * Como se escreve, em portugues, aquilo que a API devolve em maiusculas.
 *
 * Tudo junto num ficheiro porque um enum traduzido em dois sitios diverge: o
 * dia em que `EVENT_TICKET` passar a "Bilhete de evento" numa tabela e ficar
 * "Bilhete" na outra, ninguem percebe que e a mesma coisa.
 */
import type {
  BeneficiaryKind,
  DonationPurpose,
  OrderStatus,
  PaymentStatus,
  PayoutStatus,
  RevenueSource,
  TherapistStatus,
} from './types';

export const SOURCE_LABELS: Record<RevenueSource, string> = {
  DONATION: 'Doacao',
  PRODUCT: 'Loja',
  DIGITAL: 'Conteudo digital',
  EVENT_TICKET: 'Bilhete de evento',
  COURSE: 'Curso',
  SPACE: 'Espaco',
  SERVICE: 'Servico',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Por pagar',
  CONFIRMED: 'Confirmada',
  CANCELLED: 'Cancelada',
  REFUNDED: 'Reembolsada',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'A aguardar',
  PAID: 'Pago',
  FAILED: 'Falhou',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
};

export const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  PENDING: 'A caminho',
  PAID: 'Entregue',
  FAILED: 'Falhou',
};

export const BENEFICIARY_KIND_LABELS: Record<BeneficiaryKind, string> = {
  CHURCH: 'Igreja',
  ARTIST: 'Artista',
  MINISTRY: 'Ministerio',
  PARTNER: 'Parceiro',
  PLATFORM: 'Plataforma',
};

export const DONATION_PURPOSE_LABELS: Record<DonationPurpose, string> = {
  TITHE: 'Dizimo',
  OFFERING: 'Oferta',
  CAMPAIGN: 'Campanha',
};

export const THERAPIST_STATUS_LABELS: Record<TherapistStatus, string> = {
  PENDING: 'Por aprovar',
  ACTIVE: 'A atender',
  PAUSED: 'Em pausa',
  INACTIVE: 'Inactivo',
};

/**
 * A cor de cada estado.
 *
 * Tres tons e nao cinco: verde para o que esta fechado, vermelho para o que
 * correu mal, neutro para tudo o resto. "Por pagar" fica NEUTRO de proposito
 * -- uma encomenda a espera de pagamento nao e um problema, e o estado normal
 * de quase todas nos primeiros minutos. Pintar isso de amarelo enchia a tabela
 * de alarmes que ninguem pode resolver.
 */
export type Tone = 'neutral' | 'positive' | 'negative';

export const ORDER_STATUS_TONES: Record<OrderStatus, Tone> = {
  PENDING: 'neutral',
  CONFIRMED: 'positive',
  CANCELLED: 'neutral',
  REFUNDED: 'negative',
};

export const PAYMENT_STATUS_TONES: Record<PaymentStatus, Tone> = {
  PENDING: 'neutral',
  PAID: 'positive',
  FAILED: 'negative',
  CANCELLED: 'neutral',
  REFUNDED: 'negative',
};

export const PAYOUT_STATUS_TONES: Record<PayoutStatus, Tone> = {
  PENDING: 'neutral',
  PAID: 'positive',
  FAILED: 'negative',
};

export const THERAPIST_STATUS_TONES: Record<TherapistStatus, Tone> = {
  PENDING: 'neutral',
  ACTIVE: 'positive',
  PAUSED: 'neutral',
  INACTIVE: 'neutral',
};

/** 0 = domingo. Comeca no domingo porque e assim que o backend conta. */
export const WEEKDAYS = ['Domingo', 'Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado'];

/** Minutos desde a meia-noite -> "14:30". */
export function formatMinuteOfDay(minute: number): string {
  const horas = Math.floor(minute / 60);
  const minutos = minute % 60;
  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}
