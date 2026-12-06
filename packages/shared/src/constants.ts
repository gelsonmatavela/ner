/**
 * Constantes partilhadas entre backend, admin, platform e mobile.
 *
 * Regra: estes valores espelham os enums do Prisma. Se mudar um enum na base
 * de dados, mude aqui tambem -- e e por aqui que o frontend decide o que
 * mostrar (a decisao real de acesso e sempre do backend).
 */

export const ROLES = [
  'SUPER_ADMIN',
  'CHURCH_ADMIN',
  'TREASURER',
  'PASTOR',
  'LEADER',
  'THERAPIST',
  'MEMBER',
] as const;

export type Role = (typeof ROLES)[number];

/**
 * Ordem de poder: indice maior = mais permissoes.
 *
 * THERAPIST partilha o nivel do MEMBER de PROPOSITO. Nao e um degrau na
 * escada administrativa, e uma funcao: um psicologo voluntario nao gere a
 * igreja, e um administrador da igreja nao passa a poder atender pacientes.
 *
 * Por isso o direito de atender NAO se decide por esta tabela. Decide-se por
 * haver um TherapistProfile ACTIVE (ver `exigirPsicologo` no modulo de
 * terapia). Se este papel tivesse um nivel proprio acima do MEMBER, qualquer
 * CHURCH_ADMIN passaria no teste `hasAtLeastRole('THERAPIST')` e leria
 * consultas -- que e exactamente o que o modulo impede.
 */
export const ROLE_RANK: Record<Role, number> = {
  MEMBER: 0,
  THERAPIST: 0,
  LEADER: 1,
  PASTOR: 2,
  TREASURER: 3,
  CHURCH_ADMIN: 4,
  SUPER_ADMIN: 5,
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super administrador',
  CHURCH_ADMIN: 'Administrador da igreja',
  TREASURER: 'Tesoureiro',
  PASTOR: 'Pastor',
  LEADER: 'Lider',
  THERAPIST: 'Psicologo voluntario',
  MEMBER: 'Membro',
};

export function hasAtLeastRole(role: Role, required: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export const MEMBERSHIP_STATUSES = ['ACTIVE', 'INACTIVE', 'PENDING'] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const CHURCH_STATUSES = ['ACTIVE', 'SUSPENDED', 'PENDING'] as const;
export type ChurchStatus = (typeof CHURCH_STATUSES)[number];

export const USER_STATUSES = ['ACTIVE', 'BLOCKED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** Metodos de pagamento suportados em Mocambique (fase 3 do backend). */
export const PAYMENT_METHODS = [
  'MPESA',
  'EMOLA',
  'MKESH',
  'CARD',
  'BANK_TRANSFER',
  'CASH',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  MPESA: 'M-Pesa',
  EMOLA: 'e-Mola',
  MKESH: 'mKesh',
  CARD: 'Cartao',
  BANK_TRANSFER: 'Transferencia bancaria',
  CASH: 'Numerario',
};

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DEFAULT_CURRENCY = 'MZN';
export const DEFAULT_LOCALE = 'pt-MZ';
export const DEFAULT_TIMEZONE = 'Africa/Maputo';
export const DEFAULT_COUNTRY_CODE = '258';
