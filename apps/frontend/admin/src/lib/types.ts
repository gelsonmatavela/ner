/**
 * Tipos da API usados no painel.
 *
 * Espelham os schemas Zod do backend (`revenue.schemas.ts`, `auth.schemas.ts`,
 * `churches.schemas.ts`, `therapy.schemas.ts`) e o `@igreja/api-client` gera-os
 * a partir do mesmo OpenAPI. Estao aqui escritos a mao para os componentes de
 * cliente nao arrastarem o cliente gerado -- e para o ficheiro servir de
 * referencia legivel do que chega.
 */
import type { Role } from '@igreja/shared';

export type RevenueSource =
  'DONATION' | 'PRODUCT' | 'DIGITAL' | 'EVENT_TICKET' | 'COURSE' | 'SPACE' | 'SERVICE';

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
export type PayoutStatus = 'PENDING' | 'PAID' | 'FAILED';
export type BeneficiaryKind = 'CHURCH' | 'ARTIST' | 'MINISTRY' | 'PARTNER' | 'PLATFORM';
export type DonationPurpose = 'TITHE' | 'OFFERING' | 'CAMPAIGN';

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

// ------------------------------------------------------------------- conta

export interface Membership {
  churchId: string;
  churchSlug: string;
  churchName: string;
  role: Role;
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

// ------------------------------------------------------------------ igreja

export interface Church {
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'PENDING';
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  logoUrl: string | null;
  primaryColor: string;
  locale: string;
  currency: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------- catalogo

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

// -------------------------------------------------------------- encomendas

export interface OrderItem {
  id: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  donationPurpose: DonationPurpose | null;
  campaignId: string | null;
  splits: {
    beneficiaryId: string;
    beneficiaryName: string;
    basisPoints: number;
    amountCents: number;
  }[];
}

export interface Order {
  id: string;
  reference: string;
  source: RevenueSource;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  buyerName: string | null;
  buyerPhone: string | null;
  confirmedAt: string | null;
  createdAt: string;
  items: OrderItem[];
  payment: {
    id: string;
    method: string;
    status: PaymentStatus;
    amountCents: number;
    providerRef: string | null;
    paidAt: string | null;
  } | null;
}

// ------------------------------------------------------------ beneficiarios

export interface Beneficiary {
  id: string;
  kind: BeneficiaryKind;
  name: string;
  payoutPhone: string | null;
  isChurchDefault: boolean;
  active: boolean;
}

export interface BeneficiaryBalance {
  beneficiary: Beneficiary;
  creditedCents: number;
  paidOutCents: number;
  /** O que ainda esta por liquidar. */
  balanceCents: number;
}

// -------------------------------------------------------------- liquidacoes

export interface Payout {
  id: string;
  reference: string;
  beneficiaryId: string;
  beneficiaryName: string;
  status: PayoutStatus;
  amountCents: number;
  method: string;
  destination: string | null;
  note: string | null;
  paidAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

// ----------------------------------------------------------------- relatorio

export interface RevenueSummary {
  confirmedTotalCents: number;
  pendingTotalCents: number;
  bySource: { source: RevenueSource; totalCents: number; orderCount: number }[];
  byBeneficiary: {
    beneficiaryId: string;
    beneficiaryName: string;
    kind: BeneficiaryKind;
    creditedCents: number;
  }[];
}

export interface GatewayHealth {
  configured: boolean;
  reachable: boolean;
  /** false = a Base URL configurada no backend esta errada. */
  canonicalHost: boolean | null;
  baseUrl: string;
  message: string;
}

// ------------------------------------------------------------------- terapia

export type TherapistStatus = 'PENDING' | 'ACTIVE' | 'PAUSED' | 'INACTIVE';

/** Janela semanal de atendimento. Minutos desde a meia-noite, hora de Maputo. */
export interface AvailabilityWindow {
  /** 0 = domingo ... 6 = sabado. */
  weekday: number;
  startMinute: number;
  endMinute: number;
}

/**
 * O psicologo como a administracao o ve.
 *
 * E exactamente o mesmo DTO publico do site: a administracao aprova e pausa
 * voluntarios, mas nao ve mais nada deles do que um visitante ve. Nao ha aqui
 * -- nem ha rota para -- consultas, motivos ou notas clinicas. Ver o cabecalho
 * de `therapy.service.ts` no backend.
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
  /** Quanto custa a sessao, em centavos. Zero = voluntario que nao cobra. */
  priceCents: number;
  currency: string;
  acceptsUrgent: boolean;
  onDuty: boolean;
  availability: AvailabilityWindow[];
}
