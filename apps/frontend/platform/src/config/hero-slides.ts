import type { Route } from 'next';

/**
 * Slides do hero da pagina inicial.
 *
 * Cada slide e uma fotografia a toda a largura. Por cima vai um veu de cor
 * CHAPADA (nao um gradiente) para o texto branco se ler sempre, venha a
 * fotografia clara ou escura.
 */
export const heroSlides = [
  { key: 'welcome', image: '/images/culto-congregacao.jpg' },
  { key: 'sustainable', image: '/images/maos-levantadas-luz.jpg' },
  { key: 'community', image: '/images/maos-dadas-cruz.jpg' },
] as const satisfies ReadonlyArray<{
  key: string;
  image: string;
}>;

export type HeroSlide = (typeof heroSlides)[number];

export const heroActions = {
  primaryHref: '/doar' as Route,
  secondaryHref: '/eventos' as Route,
};

export const SLIDE_DURATION_MS = 7000;
