import { describe, expect, it } from 'vitest';
import {
  MoneyError,
  formatMoney,
  fromCents,
  parseMoney,
  percentOf,
  sumMoney,
  toCents,
} from './money.js';

describe('formatMoney', () => {
  it('formata no padrao mocambicano', () => {
    expect(formatMoney(150000)).toBe('1.500,00 MT');
    expect(formatMoney(0)).toBe('0,00 MT');
    expect(formatMoney(5)).toBe('0,05 MT');
    expect(formatMoney(123456789)).toBe('1.234.567,89 MT');
  });

  it('suporta valores negativos e esconder o simbolo', () => {
    expect(formatMoney(-25050)).toBe('-250,50 MT');
    expect(formatMoney(150000, { showSymbol: false })).toBe('1.500,00');
  });

  it('recusa valores que nao sejam centavos inteiros', () => {
    expect(() => formatMoney(1500.5)).toThrow(MoneyError);
  });
});

describe('toCents / fromCents', () => {
  it('converte sem erro de virgula flutuante', () => {
    expect(toCents(1500.5)).toBe(150050);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(fromCents(150050)).toBe(1500.5);
  });
});

describe('parseMoney', () => {
  it('le valores escritos por pessoas', () => {
    expect(parseMoney('1.500,00')).toBe(150000);
    expect(parseMoney('1500')).toBe(150000);
    expect(parseMoney('1500,5')).toBe(150050);
    expect(parseMoney('1.500,00 MT')).toBe(150000);
  });

  it('devolve null quando nao e numero', () => {
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('')).toBeNull();
  });
});

describe('sumMoney / percentOf', () => {
  it('soma centavos', () => {
    expect(sumMoney([100000, 50000, 25])).toBe(150025);
    expect(sumMoney([])).toBe(0);
  });

  it('calcula percentagens arredondadas ao centavo', () => {
    expect(percentOf(150000, 10)).toBe(15000);
    expect(percentOf(333, 10)).toBe(33);
  });
});
