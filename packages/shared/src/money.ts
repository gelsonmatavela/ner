/**
 * Dinheiro.
 *
 * REGRA DO PROJECTO: dinheiro nunca e float. Guardamos e transportamos
 * *centavos* como inteiro (Decimal no Prisma quando precisar de agregacoes
 * exactas). 1.500,00 MT = 150000 centavos.
 */

import { DEFAULT_CURRENCY } from './constants.js';

/** Inteiro em centavos. Alias nominal para dar intencao ao tipo. */
export type Cents = number;

export class MoneyError extends Error {}

export function assertCents(value: number): asserts value is Cents {
  if (!Number.isInteger(value)) {
    throw new MoneyError(`Valor monetario tem de ser um inteiro em centavos: recebido ${value}`);
  }
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`Valor monetario fora do intervalo seguro: ${value}`);
  }
}

/** 1500.5 (meticais) -> 150050 (centavos). Arredonda ao centavo mais proximo. */
export function toCents(amount: number): Cents {
  if (!Number.isFinite(amount)) throw new MoneyError(`Valor invalido: ${amount}`);
  return Math.round(amount * 100);
}

/** 150050 (centavos) -> 1500.5 (meticais). So para apresentacao/graficos. */
export function fromCents(cents: Cents): number {
  assertCents(cents);
  return cents / 100;
}

/**
 * Formata centavos no formato mocambicano: 150000 -> "1.500,00 MT".
 *
 * Formatacao manual de proposito: o Intl com pt-MZ depende do ICU disponivel
 * e varia entre Node, browser e React Native. Aqui o resultado e sempre igual.
 */
export function formatMoney(
  cents: Cents,
  options: { currency?: string; showSymbol?: boolean; decimals?: number } = {},
): string {
  const { currency = DEFAULT_CURRENCY, showSymbol = true, decimals = 2 } = options;
  assertCents(cents);

  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const whole = Math.trunc(absolute / 100);
  const fraction = absolute % 100;

  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimalPart =
    decimals > 0 ? `,${String(fraction).padStart(2, '0').slice(0, decimals)}` : '';
  const symbol = showSymbol ? ` ${currencySymbol(currency)}` : '';

  return `${negative ? '-' : ''}${grouped}${decimalPart}${symbol}`;
}

export function currencySymbol(currency: string): string {
  switch (currency.toUpperCase()) {
    case 'MZN':
      return 'MT';
    case 'USD':
      return 'USD';
    case 'EUR':
      return 'EUR';
    case 'ZAR':
      return 'R';
    default:
      return currency.toUpperCase();
  }
}

/**
 * Le texto escrito por pessoas ("1.500,00", "1500,5", "1 500") e devolve
 * centavos. Devolve null se nao for um numero reconhecivel.
 */
export function parseMoney(input: string): Cents | null {
  const cleaned = input
    // Remove espacos, incluindo nao-separavel (U+00A0) e fino (U+202F).
    .replace(/[\s\u00A0\u202F]/g, '')
    .replace(/mt|mzn/gi, '')
    .replace(/\./g, '')
    .replace(',', '.');
  if (cleaned === '' || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return toCents(Number(cleaned));
}

/** Soma segura (valida que tudo sao centavos inteiros). */
export function sumMoney(values: readonly Cents[]): Cents {
  return values.reduce<Cents>((total, value) => {
    assertCents(value);
    return total + value;
  }, 0);
}

/**
 * Percentagem de um valor, arredondada ao centavo (ex.: dizimo, comissao da
 * plataforma, taxa do provider de pagamento).
 */
export function percentOf(cents: Cents, percent: number): Cents {
  assertCents(cents);
  return Math.round((cents * percent) / 100);
}
