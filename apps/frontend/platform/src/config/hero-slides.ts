import type { Route } from 'next';

/**
 * Slides do hero da pagina inicial.
 *
 * `image: null` enquanto nao houver fotografias da igreja -- nesse caso o hero
 * pinta um bloco de cor chapada (sem gradientes) em vez de uma foto. Assim que
 * existir arte, basta apontar para /public/images/....
 */
export const heroSlides = [
  { key: 'welcome', image: null, tone: 'primary' },
  { key: 'sustainable', image: null, tone: 'deep' },
  { key: 'community', image: null, tone: 'accent' },
] as const satisfies ReadonlyArray<{
  key: string;
  image: string | null;
  tone: 'primary' | 'deep' | 'accent';
}>;

export type HeroSlide = (typeof heroSlides)[number];

/** Superficie de cada slide e a cor de texto correspondente (par M3). */
export const heroSurfaceStyles: Record<HeroSlide['tone'], string> = {
  primary: 'bg-primary-container',
  deep: 'bg-secondary-container',
  accent: 'bg-tertiary-container',
};

export const heroTextStyles: Record<HeroSlide['tone'], string> = {
  primary: 'text-on-primary-container',
  deep: 'text-on-secondary-container',
  accent: 'text-on-tertiary-container',
};

export const heroActions = {
  primaryHref: '/doar' as Route,
  secondaryHref: '/eventos' as Route,
};

export const SLIDE_DURATION_MS = 7000;
