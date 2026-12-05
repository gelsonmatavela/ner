import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { routing, type Locale } from './routing';

/**
 * Valida o segmento [locale] e estreita o tipo de `string` para `Locale`.
 *
 * Todas as paginas comecam por aqui: um idioma desconhecido (/fr/...) devolve
 * 404 em vez de renderizar com as mensagens por defeito.
 */
export function assertLocale(value: string): Locale {
  if (!hasLocale(routing.locales, value)) notFound();
  return value;
}
