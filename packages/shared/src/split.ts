/**
 * Divisao de receita entre beneficiarios.
 *
 * O problema: 1.000,00 MT divididos em 70% / 25% / 5% dao contas redondas,
 * mas 333,33 MT divididos em tres partes iguais nao. Se cada parcela for
 * arredondada por si, a soma deixa de bater com o total -- e numa igreja que
 * publica as contas, um metical perdido e uma pergunta na assembleia.
 *
 * A solucao usada aqui e o metodo do maior resto:
 *   1. cada parcela leva a sua parte inteira (divisao sem virgula);
 *   2. o que sobrar e distribuido, um centavo de cada vez, por quem ficou com
 *      o maior resto.
 *
 * Garantias:
 *   - tudo em inteiros: nunca ha virgula flutuante pelo meio;
 *   - a soma das parcelas e SEMPRE exactamente o total;
 *   - o resultado e deterministico (empates resolvem-se pela ordem dada), por
 *     isso recalcular uma divisao antiga da o mesmo resultado.
 */

import type { Cents } from './money.js';
import { assertCents } from './money.js';

/**
 * Percentagens em pontos base (basis points): 1% = 100 pb, 100% = 10 000 pb.
 *
 * Guardamos pontos base em vez de percentagens decimais porque sao inteiros --
 * 33,33% e 3333 pb, sem casas decimais a arredondar na base de dados.
 */
export const BASIS_POINTS_TOTAL = 10_000;

export class SplitError extends Error {}

export interface SplitShare {
  /** Identificador do beneficiario (id na base de dados, chave, o que for). */
  key: string;
  basisPoints: number;
}

export interface SplitResult {
  key: string;
  basisPoints: number;
  amountCents: Cents;
}

/** 70 -> 7000 pb. Aceita decimais: 33,33 -> 3333 pb. */
export function percentToBasisPoints(percent: number): number {
  if (!Number.isFinite(percent)) throw new SplitError(`Percentagem invalida: ${percent}`);
  return Math.round(percent * 100);
}

/** 7000 pb -> 70. Para apresentacao. */
export function basisPointsToPercent(basisPoints: number): number {
  return basisPoints / 100;
}

function assertShares(shares: readonly SplitShare[]): void {
  if (shares.length === 0) {
    throw new SplitError('A divisao precisa de pelo menos um beneficiario.');
  }

  const keys = new Set<string>();
  let total = 0;

  for (const share of shares) {
    if (!Number.isInteger(share.basisPoints) || share.basisPoints < 0) {
      throw new SplitError(
        `Pontos base invalidos para "${share.key}": ${share.basisPoints}. Use inteiros nao negativos.`,
      );
    }
    if (keys.has(share.key)) {
      throw new SplitError(`Beneficiario repetido na divisao: "${share.key}".`);
    }
    keys.add(share.key);
    total += share.basisPoints;
  }

  if (total !== BASIS_POINTS_TOTAL) {
    throw new SplitError(
      `As partes tem de somar 100% (${BASIS_POINTS_TOTAL} pb). Somam ${total} pb (${basisPointsToPercent(total)}%).`,
    );
  }
}

/**
 * Divide `totalCents` pelas partes indicadas.
 *
 * ```ts
 * splitAmount(100_000, [
 *   { key: 'cantor', basisPoints: 7000 },
 *   { key: 'igreja', basisPoints: 2500 },
 *   { key: 'plataforma', basisPoints: 500 },
 * ]);
 * // [ { cantor, 70000 }, { igreja, 25000 }, { plataforma, 5000 } ]
 * ```
 */
export function splitAmount(totalCents: Cents, shares: readonly SplitShare[]): SplitResult[] {
  assertCents(totalCents);
  assertShares(shares);

  if (totalCents === 0) {
    return shares.map((share) => ({ ...share, amountCents: 0 }));
  }

  const negative = totalCents < 0;
  const absolute = Math.abs(totalCents);

  // Parte inteira de cada beneficiario, guardando o resto para o desempate.
  const rows = shares.map((share, index) => {
    const exact = absolute * share.basisPoints;
    return {
      index,
      key: share.key,
      basisPoints: share.basisPoints,
      amountCents: Math.floor(exact / BASIS_POINTS_TOTAL),
      remainder: exact % BASIS_POINTS_TOTAL,
    };
  });

  let distributed = rows.reduce((sum, row) => sum + row.amountCents, 0);
  let leftover = absolute - distributed;

  // Os centavos que sobram vao para quem ficou com o maior resto. Em caso de
  // empate ganha quem aparece primeiro na lista -- e o que torna o resultado
  // reproduzivel.
  const byRemainder = [...rows].sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  let cursor = 0;
  while (leftover > 0) {
    const row = byRemainder[cursor % byRemainder.length]!;
    row.amountCents += 1;
    leftover -= 1;
    cursor += 1;
  }

  distributed = rows.reduce((sum, row) => sum + row.amountCents, 0);
  /* c8 ignore next 5 -- rede de seguranca: so dispara se a matematica acima mudar */
  if (distributed !== absolute) {
    throw new SplitError(
      `Divisao inconsistente: as parcelas somam ${distributed} mas o total e ${absolute}.`,
    );
  }

  return rows.map((row) => ({
    key: row.key,
    basisPoints: row.basisPoints,
    amountCents: negative ? -row.amountCents : row.amountCents,
  }));
}

/** Atalho para o caso mais comum: tudo para a igreja. */
export function wholeAmountTo(key: string, totalCents: Cents): SplitResult[] {
  return splitAmount(totalCents, [{ key, basisPoints: BASIS_POINTS_TOTAL }]);
}
