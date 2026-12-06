/**
 * Tipos da API usados nos ecras.
 *
 * Espelham os schemas Zod do backend (`revenue.schemas.ts`, `auth.schemas.ts`)
 * e o `@igreja/api-client` gera-os a partir do mesmo OpenAPI. Estao aqui
 * escritos a mao para os componentes de cliente nao arrastarem o cliente
 * gerado -- e para o ficheiro servir de referencia legivel do que chega.
 */

export type RevenueSource =
  'DONATION' | 'PRODUCT' | 'DIGITAL' | 'EVENT_TICKET' | 'COURSE' | 'SPACE' | 'SERVICE';

export type DonationPurpose = 'TITHE' | 'OFFERING' | 'CAMPAIGN';

/** Os metodos que passam pela gateway. Numerario e transferencia sao manuais. */
export type GatewayMethod = 'MPESA' | 'EMOLA' | 'MKESH' | 'CARD';

export interface Availability {
  /** STOCK = unidades fisicas · SEATS = lotacao · UNLIMITED = sem limite. */
  kind: 'STOCK' | 'SEATS' | 'UNLIMITED';
  remaining: number | null;
  total: number | null;
  taken: number;
  soldOut: boolean;
  maxPerOrder: number;
}

export interface SplitRule {
  beneficiaryId: string;
  beneficiaryName: string;
  basisPoints: number;
}

export interface CatalogItem {
  id: string;
  source: RevenueSource;
  slug: string;
  name: string;
  summary: string | null;
  description: string | null;
  imageUrl: string | null;
  priceCents: number;
  currency: string;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  capacity: number | null;
  requiresRegistration: boolean;
  stock: number | null;
  availability: Availability;
  splitRules: SplitRule[];
}

export interface Paginated<T> {
  data: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}

export interface OrderPayment {
  id: string;
  method: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  amountCents: number;
  providerRef: string | null;
  paidAt: string | null;
}

export interface Order {
  id: string;
  reference: string;
  source: RevenueSource;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED';
  totalCents: number;
  currency: string;
  buyerName: string | null;
  buyerPhone: string | null;
  confirmedAt: string | null;
  createdAt: string;
  items: {
    id: string;
    description: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
    donationPurpose: DonationPurpose | null;
    campaignId: string | null;
  }[];
  payment: OrderPayment | null;
}

/** O essencial de uma encomenda, sem dados pessoais. Publico pelo id. */
export interface OrderSummary {
  id: string;
  reference: string;
  source: RevenueSource;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED';
  totalCents: number;
  currency: string;
  createdAt: string;
  items: { description: string; quantity: number; totalCents: number }[];
  payment: {
    status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
    amountCents: number;
    paidAt: string | null;
  } | null;
}

export interface Checkout {
  paymentId: string;
  orderId: string;
  orderReference: string;
  status: 'paid' | 'pending' | 'failed';
  method: GatewayMethod;
  amountCents: number;
  /** Pagina segura do NetShop. So vem preenchido no cartao. */
  checkoutUrl: string | null;
  settled: boolean;
  message: string;
  failureReason: string | null;
}

export interface PaymentState {
  paymentId: string;
  orderId: string;
  orderStatus: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED';
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  amountCents: number;
  providerRef: string | null;
  paidAt: string | null;
  failureReason: string | null;
  message: string;
}

export interface Membership {
  churchId: string;
  churchSlug: string;
  churchName: string;
  role: 'SUPER_ADMIN' | 'CHURCH_ADMIN' | 'TREASURER' | 'PASTOR' | 'LEADER' | 'THERAPIST' | 'MEMBER';
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  isSuperAdmin: boolean;
  memberships: Membership[];
  createdAt: string;
}

export interface Session {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

// ------------------------------------------------------------------- terapia

export type TherapistStatus = 'PENDING' | 'ACTIVE' | 'PAUSED' | 'INACTIVE';
export type AppointmentKind = 'SCHEDULED' | 'URGENT';
export type AppointmentStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'
  | 'EXPIRED';

/** Janela semanal de atendimento. Minutos desde a meia-noite, hora de Maputo. */
export interface AvailabilityWindow {
  /** 0 = domingo ... 6 = sabado. */
  weekday: number;
  startMinute: number;
  endMinute: number;
}

/**
 * O psicologo como o site publico o conhece.
 *
 * Sem email nem telefone, de proposito: o contacto faz-se marcando, para o
 * pedido ficar registado. E o backend que decide isto -- aqui so se espelha.
 */
export interface Therapist {
  id: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  photoUrl: string | null;
  licenseRef: string | null;
  specialties: string[];
  languages: string[];
  sessionMinutes: number;
  /** Quanto custa a sessao, em centavos. Zero = nao se paga. */
  priceCents: number;
  currency: string;
  acceptsUrgent: boolean;
  onDuty: boolean;
  availability: AvailabilityWindow[];
}

/** O perfil de quem atende, visto por ele proprio: leva o estado de aprovacao. */
export interface MyTherapist extends Therapist {
  status: TherapistStatus;
}

export interface Appointment {
  id: string;
  reference: string;
  kind: AppointmentKind;
  status: AppointmentStatus;
  reason: string | null;
  scheduledFor: string | null;
  durationMinutes: number;
  priceCents: number;
  /** A encomenda a pagar. Null quando e gratuita ou ja esta paga. */
  orderId: string | null;
  /** So vem preenchido quando a sessao esta prestes a comecar ou a decorrer. */
  videoRoom: string | null;
  therapist: { id: string; displayName: string; photoUrl: string | null } | null;
  cancelReason: string | null;
  createdAt: string;
  acceptedAt: string | null;
}

/** Um pedido urgente por assumir, como o psicologo de servico o ve. */
export interface UrgentQueueItem {
  id: string;
  reference: string;
  createdAt: string;
  /** Ha quanto tempo a pessoa espera. O unico sinal de triagem que ha. */
  waitingMinutes: number;
  /** So o primeiro nome -- chega para a tratar por ela, sem a identificar. */
  patientFirstName: string;
}
