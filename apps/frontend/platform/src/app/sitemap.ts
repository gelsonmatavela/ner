import type { MetadataRoute } from 'next';
import { events } from '@/config/events';
import { defaultLocale, locales } from '@/i18n/routing';

/**
 * Mapa do site com alternativas de idioma.
 *
 * `lastModified` e uma constante de proposito: com cacheComponents activo, um
 * `new Date()` aqui faz o sitemap passar a ser gerado a cada pedido em vez de
 * ficar pre-renderizado no build (e isso acontece sem aviso nenhum).
 * Actualizar esta data quando o conteudo mudar de forma relevante.
 */
const LAST_MODIFIED = '2026-12-05';

export const BASE_URL = process.env['NEXT_PUBLIC_SITE_URL'] ?? 'https://vidanova.co.mz';

/** "/" no idioma por defeito nao leva prefixo; os outros levam. */
function urlFor(locale: string, path: string): string {
  const prefix = locale === defaultLocale ? '' : `/${locale}`;
  return `${BASE_URL}${prefix}${path}`;
}

const staticPaths = [
  { path: '', priority: 1 },
  { path: '/sobre', priority: 0.8 },
  { path: '/eventos', priority: 0.9 },
  { path: '/conteudo', priority: 0.8 },
  { path: '/cursos', priority: 0.7 },
  { path: '/loja', priority: 0.7 },
  { path: '/doar', priority: 0.9 },
  { path: '/contactos', priority: 0.6 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const eventPaths = events.map((event) => ({
    path: `/eventos/${event.slug}`,
    priority: 0.6,
  }));

  return [...staticPaths, ...eventPaths].map((entry) => ({
    url: urlFor(defaultLocale, entry.path),
    lastModified: LAST_MODIFIED,
    changeFrequency: 'weekly' as const,
    priority: entry.priority,
    alternates: {
      languages: Object.fromEntries(locales.map((locale) => [locale, urlFor(locale, entry.path)])),
    },
  }));
}
