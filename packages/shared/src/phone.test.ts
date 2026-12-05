import { describe, expect, it } from 'vitest';
import {
  formatPhone,
  getOperator,
  isValidMozambiquePhone,
  normalizePhone,
  suggestWallet,
} from './phone.js';

describe('normalizePhone', () => {
  it('aceita os varios formatos usados pelas pessoas', () => {
    expect(normalizePhone('841234567')).toBe('+258841234567');
    expect(normalizePhone('84 123 4567')).toBe('+258841234567');
    expect(normalizePhone('+258 84 123 4567')).toBe('+258841234567');
    expect(normalizePhone('258841234567')).toBe('+258841234567');
    expect(normalizePhone('00258841234567')).toBe('+258841234567');
  });

  it('rejeita prefixos que nao existem em Mocambique', () => {
    expect(normalizePhone('881234567')).toBeNull();
    expect(normalizePhone('12345')).toBeNull();
    expect(isValidMozambiquePhone('881234567')).toBe(false);
    expect(isValidMozambiquePhone('861234567')).toBe(true);
  });
});

describe('operador e carteira movel', () => {
  it('mapeia prefixo -> operador', () => {
    expect(getOperator('841234567')).toBe('VODACOM');
    expect(getOperator('871234567')).toBe('MOVITEL');
    expect(getOperator('821234567')).toBe('TMCEL');
  });

  it('sugere a carteira certa para o checkout', () => {
    expect(suggestWallet('+258851234567')).toBe('MPESA');
    expect(suggestWallet('+258861234567')).toBe('EMOLA');
    expect(suggestWallet('+258831234567')).toBe('MKESH');
    expect(suggestWallet('999')).toBeNull();
  });
});

describe('formatPhone', () => {
  it('formata para apresentacao', () => {
    expect(formatPhone('+258841234567')).toBe('+258 84 123 4567');
  });
});
