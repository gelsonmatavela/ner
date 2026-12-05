import { defineRouting } from 'next-intl/routing';

export const locales = ['pt', 'en'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'pt';

/** Nomes sempre na propria lingua -- por isso nao vivem nos messages. */
export const localeNames: Record<Locale, string> = {
  pt: 'Portugues',
  en: 'English',
};

export const routing = defineRouting({
  locales,
  defaultLocale,
  // "as-needed": o portugues serve em /, o ingles em /en.
  localePrefix: 'as-needed',
});
