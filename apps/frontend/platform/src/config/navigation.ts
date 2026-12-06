import type { Route } from 'next';

/**
 * Navegacao do site. Ao contrario de um site de uma pagina so, aqui sao rotas
 * reais -- o `Link` do next-intl trata do prefixo de idioma.
 */
export const navigationLinks = [
  { labelKey: 'about', href: '/sobre' },
  { labelKey: 'events', href: '/eventos' },
  { labelKey: 'content', href: '/conteudo' },
  { labelKey: 'courses', href: '/cursos' },
  { labelKey: 'therapy', href: '/terapia' },
  { labelKey: 'store', href: '/loja' },
  { labelKey: 'contact', href: '/contactos' },
] as const satisfies ReadonlyArray<{ labelKey: string; href: Route }>;

export type NavigationLink = (typeof navigationLinks)[number];

/** Accao principal, destacada a vermelho no header e no menu. */
export const primaryAction = { labelKey: 'donate', href: '/doar' } as const;

/** Agrupamentos do rodape. */
export const footerLinkGroups = [
  {
    key: 'church',
    links: [
      { labelKey: 'about', href: '/sobre' },
      { labelKey: 'contact', href: '/contactos' },
      { labelKey: 'events', href: '/eventos' },
    ],
  },
  {
    key: 'participate',
    links: [
      { labelKey: 'content', href: '/conteudo' },
      { labelKey: 'courses', href: '/cursos' },
      { labelKey: 'therapy', href: '/terapia' },
      { labelKey: 'store', href: '/loja' },
      { labelKey: 'donate', href: '/doar' },
    ],
  },
] as const satisfies ReadonlyArray<{
  key: string;
  links: ReadonlyArray<{ labelKey: string; href: Route }>;
}>;
