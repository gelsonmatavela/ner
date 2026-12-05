/**
 * Telefones mocambicanos.
 *
 * Formato canonico guardado na base de dados: E.164 sem espacos -> +258841234567
 * Prefixos (9 digitos, comecam por 8):
 *   82, 83 -> Tmcel   (carteira mKesh)
 *   84, 85 -> Vodacom (carteira M-Pesa)
 *   86, 87 -> Movitel (carteira e-Mola)
 */

import type { PaymentMethod } from './constants.js';
import { DEFAULT_COUNTRY_CODE } from './constants.js';

export type MobileOperator = 'VODACOM' | 'MOVITEL' | 'TMCEL';

const OPERATOR_BY_PREFIX: Record<string, MobileOperator> = {
  '82': 'TMCEL',
  '83': 'TMCEL',
  '84': 'VODACOM',
  '85': 'VODACOM',
  '86': 'MOVITEL',
  '87': 'MOVITEL',
};

const WALLET_BY_OPERATOR: Record<MobileOperator, PaymentMethod> = {
  VODACOM: 'MPESA',
  MOVITEL: 'EMOLA',
  TMCEL: 'MKESH',
};

/** Reduz a 9 digitos nacionais, aceitando +258, 258, 00258 ou nada. */
function nationalDigits(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '');
  if (digits.length === 9) return digits;
  if (digits.length === 12 && digits.startsWith(DEFAULT_COUNTRY_CODE)) return digits.slice(3);
  if (digits.length === 14 && digits.startsWith(`00${DEFAULT_COUNTRY_CODE}`))
    return digits.slice(5);
  return null;
}

export function isValidMozambiquePhone(input: string): boolean {
  const national = nationalDigits(input);
  if (national === null) return false;
  return national.slice(0, 2) in OPERATOR_BY_PREFIX;
}

/** "84 123 4567" -> "+258841234567". Devolve null se nao for valido. */
export function normalizePhone(input: string): string | null {
  const national = nationalDigits(input);
  if (national === null || !(national.slice(0, 2) in OPERATOR_BY_PREFIX)) return null;
  return `+${DEFAULT_COUNTRY_CODE}${national}`;
}

/** "+258841234567" -> "+258 84 123 4567" (apresentacao). */
export function formatPhone(input: string): string {
  const national = nationalDigits(input);
  if (national === null) return input;
  return `+${DEFAULT_COUNTRY_CODE} ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
}

export function getOperator(input: string): MobileOperator | null {
  const national = nationalDigits(input);
  if (national === null) return null;
  return OPERATOR_BY_PREFIX[national.slice(0, 2)] ?? null;
}

/**
 * Carteira movel sugerida para o numero -- usado para pre-seleccionar o
 * metodo no checkout (M-Pesa para 84/85, e-Mola para 86/87, mKesh para 82/83).
 */
export function suggestWallet(input: string): PaymentMethod | null {
  const operator = getOperator(input);
  return operator ? WALLET_BY_OPERATOR[operator] : null;
}
