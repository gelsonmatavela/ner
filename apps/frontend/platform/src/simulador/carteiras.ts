/**
 * PINs de teste da carteira movel.
 *
 * O PIN so diz por que carteira sai o dinheiro (M-Pesa, e-Mola, mKesh). Nao
 * e um utilizador da plataforma: quem paga pelo *0001# nao precisa de conta,
 * e so se identifica se quiser.
 */
import type { Rede } from './api';

export const PINS: Record<string, Rede> = {
  '1234': 'MPESA',
  '2345': 'MPESA',
  '3456': 'MPESA',
  '4567': 'EMOLA',
  '5678': 'EMOLA',
  '6789': 'MKESH',
};

export function carteiraDoPin(pin: string): Rede | undefined {
  return PINS[pin];
}
