import { Banknote, HandHeart, Smartphone, Target } from 'lucide-react';

/**
 * Formas de contribuir.
 *
 * Os metodos espelham os do backend (PAYMENT_METHODS em @igreja/shared). Os
 * numeros sao de DEMONSTRACAO -- substituir pelos da igreja antes de publicar.
 * Enquanto o modulo de pagamentos (fase 3) nao existir, o botao "Doar" leva a
 * esta pagina com as instrucoes manuais.
 */
export const givingPurposes = [
  { key: 'tithe', icon: HandHeart, suggestedCents: [] },
  { key: 'offering', icon: Banknote, suggestedCents: [10_000, 50_000, 100_000, 250_000] },
  { key: 'campaign', icon: Target, suggestedCents: [50_000, 100_000, 500_000] },
] as const satisfies ReadonlyArray<{
  key: string;
  icon: typeof HandHeart;
  suggestedCents: ReadonlyArray<number>;
}>;

export type GivingPurpose = (typeof givingPurposes)[number];

export const paymentMethods = [
  { key: 'MPESA', labelKey: 'mpesa', number: '84 123 4567', icon: Smartphone },
  { key: 'EMOLA', labelKey: 'emola', number: '86 123 4567', icon: Smartphone },
  { key: 'MKESH', labelKey: 'mkesh', number: '82 123 4567', icon: Smartphone },
  { key: 'BANK_TRANSFER', labelKey: 'bank', number: '0000 0000 0000 0000 00', icon: Banknote },
] as const satisfies ReadonlyArray<{
  key: string;
  labelKey: string;
  number: string;
  icon: typeof Smartphone;
}>;

export type PaymentMethodOption = (typeof paymentMethods)[number];
