/**
 * Datas em pt, fuso Africa/Maputo (UTC+2).
 *
 * O backend guarda sempre UTC; a formatacao para o utilizador acontece aqui.
 */

import { DEFAULT_LOCALE, DEFAULT_TIMEZONE } from './constants.js';

const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Marco',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function parts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const result: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') result[part.type] = part.value;
  }
  return result as { year: string; month: string; day: string; hour: string; minute: string };
}

export function toDate(value: Date | string | number): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`Data invalida: ${String(value)}`);
  return date;
}

/** 05/12/2026 */
export function formatDate(value: Date | string | number, timeZone = DEFAULT_TIMEZONE): string {
  const { day, month, year } = parts(toDate(value), timeZone);
  return `${day}/${month}/${year}`;
}

/** 05/12/2026 14:30 */
export function formatDateTime(value: Date | string | number, timeZone = DEFAULT_TIMEZONE): string {
  const { day, month, year, hour, minute } = parts(toDate(value), timeZone);
  return `${day}/${month}/${year} ${hour}:${minute}`;
}

/** 5 de Dezembro de 2026 */
export function formatDateLong(value: Date | string | number, timeZone = DEFAULT_TIMEZONE): string {
  const { day, month, year } = parts(toDate(value), timeZone);
  const monthName = MONTHS_PT[Number(month) - 1] ?? month;
  return `${Number(day)} de ${monthName} de ${year}`;
}

/** Chave de mes para relatorios e agregacoes: "2026-12". */
export function monthKey(value: Date | string | number, timeZone = DEFAULT_TIMEZONE): string {
  const { year, month } = parts(toDate(value), timeZone);
  return `${year}-${month}`;
}

export const locale = DEFAULT_LOCALE;
export const timezone = DEFAULT_TIMEZONE;
