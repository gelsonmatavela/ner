import { describe, expect, it } from 'vitest';
import { formatMoney } from './money.js';
import {
  BASIS_POINTS_TOTAL,
  SplitError,
  basisPointsToPercent,
  percentToBasisPoints,
  splitAmount,
  wholeAmountTo,
} from './split.js';

const sum = (rows: { amountCents: number }[]) => rows.reduce((t, r) => t + r.amountCents, 0);

describe('splitAmount', () => {
  it('divide a venda de musica entre cantor, igreja e plataforma', () => {
    const result = splitAmount(100_000, [
      { key: 'cantor', basisPoints: 7000 },
      { key: 'igreja', basisPoints: 2500 },
      { key: 'plataforma', basisPoints: 500 },
    ]);

    expect(result.map((row) => row.amountCents)).toEqual([70_000, 25_000, 5000]);
    expect(formatMoney(result[0]!.amountCents)).toBe('700,00 MT');
  });

  it('nao perde nem inventa centavos quando a conta nao e redonda', () => {
    // 333,33 MT a dividir por tres partes iguais: 11111,00 cada nao existe.
    const total = 33_333;
    const result = splitAmount(total, [
      { key: 'a', basisPoints: 3334 },
      { key: 'b', basisPoints: 3333 },
      { key: 'c', basisPoints: 3333 },
    ]);

    expect(sum(result)).toBe(total);
  });

  it('a soma bate ao centavo em todos os valores de 1 a 2000', () => {
    const shares = [
      { key: 'cantor', basisPoints: 7000 },
      { key: 'igreja', basisPoints: 2500 },
      { key: 'plataforma', basisPoints: 500 },
    ];

    for (let total = 1; total <= 2000; total += 1) {
      expect(sum(splitAmount(total, shares))).toBe(total);
    }
  });

  it('da o centavo que sobra a quem tem o maior resto', () => {
    // 10 centavos em 3 partes iguais: 3 + 3 + 3 sobra 1.
    const result = splitAmount(10, [
      { key: 'a', basisPoints: 3333 },
      { key: 'b', basisPoints: 3333 },
      { key: 'c', basisPoints: 3334 },
    ]);

    expect(result.map((row) => row.amountCents)).toEqual([3, 3, 4]);
    expect(sum(result)).toBe(10);
  });

  it('desempata pela ordem dada, para a divisao ser sempre reproduzivel', () => {
    const shares = [
      { key: 'primeiro', basisPoints: 5000 },
      { key: 'segundo', basisPoints: 5000 },
    ];

    const once = splitAmount(101, shares);
    const twice = splitAmount(101, shares);

    expect(once.map((r) => r.amountCents)).toEqual([51, 50]);
    expect(twice).toEqual(once);
  });

  it('aceita beneficiarios com 0% sem lhes dar nada', () => {
    const result = splitAmount(50_000, [
      { key: 'igreja', basisPoints: 10_000 },
      { key: 'cantor', basisPoints: 0 },
    ]);

    expect(result[1]!.amountCents).toBe(0);
    expect(sum(result)).toBe(50_000);
  });

  it('trata o gratuito (total zero) sem rebentar', () => {
    const result = splitAmount(0, [
      { key: 'igreja', basisPoints: 7000 },
      { key: 'cantor', basisPoints: 3000 },
    ]);

    expect(result.every((row) => row.amountCents === 0)).toBe(true);
  });

  it('divide valores negativos (reembolsos) com o mesmo criterio', () => {
    const venda = splitAmount(100_000, [
      { key: 'cantor', basisPoints: 7000 },
      { key: 'igreja', basisPoints: 3000 },
    ]);
    const reembolso = splitAmount(-100_000, [
      { key: 'cantor', basisPoints: 7000 },
      { key: 'igreja', basisPoints: 3000 },
    ]);

    // Devolver anula a venda exactamente, linha a linha.
    expect(reembolso.map((r) => r.amountCents)).toEqual(venda.map((r) => -r.amountCents));
  });
});

describe('validacao da divisao', () => {
  it('recusa partes que nao somam 100%', () => {
    expect(() =>
      splitAmount(1000, [
        { key: 'cantor', basisPoints: 7000 },
        { key: 'igreja', basisPoints: 2000 },
      ]),
    ).toThrow(SplitError);
  });

  it('recusa beneficiarios repetidos', () => {
    expect(() =>
      splitAmount(1000, [
        { key: 'igreja', basisPoints: 5000 },
        { key: 'igreja', basisPoints: 5000 },
      ]),
    ).toThrow(/repetido/);
  });

  it('recusa pontos base negativos ou com casas decimais', () => {
    expect(() => splitAmount(1000, [{ key: 'a', basisPoints: -10_000 }])).toThrow(SplitError);
    expect(() => splitAmount(1000, [{ key: 'a', basisPoints: 10_000.5 }])).toThrow(SplitError);
  });

  it('recusa uma lista vazia', () => {
    expect(() => splitAmount(1000, [])).toThrow(SplitError);
  });

  it('recusa totais que nao sejam centavos inteiros', () => {
    expect(() => splitAmount(10.5, [{ key: 'a', basisPoints: 10_000 }])).toThrow();
  });
});

describe('percentagens e pontos base', () => {
  it('converte nos dois sentidos', () => {
    expect(percentToBasisPoints(70)).toBe(7000);
    expect(percentToBasisPoints(33.33)).toBe(3333);
    expect(basisPointsToPercent(7000)).toBe(70);
    expect(BASIS_POINTS_TOTAL).toBe(10_000);
  });

  it('wholeAmountTo entrega tudo a um so beneficiario', () => {
    const result = wholeAmountTo('igreja', 75_000);
    expect(result).toEqual([{ key: 'igreja', basisPoints: 10_000, amountCents: 75_000 }]);
  });
});
