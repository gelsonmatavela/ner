import type messages from '../messages/pt.json';
import type { routing } from './i18n/routing';

/**
 * Da tipos as chaves de traducao: t("hero.slides.welcome.title") passa a ser
 * verificado pelo TypeScript, e uma chave errada falha no build.
 */
declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
