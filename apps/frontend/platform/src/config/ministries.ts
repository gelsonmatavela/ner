import { Baby, BookOpen, HandHeart, Handshake, Heart, Music, Sprout, Users } from 'lucide-react';

/**
 * Ministerios da igreja.
 *
 * `tone` escolhe uma cor chapada do tema -- nao ha gradientes no site, a
 * variacao visual vem da alternancia de blocos de cor.
 */
export type MinistryTone = 'deep' | 'brand' | 'light' | 'accent';

export const ministries = [
  { key: 'worship', icon: Music, tone: 'deep' },
  { key: 'youth', icon: Sprout, tone: 'brand' },
  { key: 'children', icon: Baby, tone: 'light' },
  { key: 'women', icon: Heart, tone: 'accent' },
  { key: 'men', icon: Users, tone: 'brand' },
  { key: 'smallGroups', icon: BookOpen, tone: 'light' },
  { key: 'socialAction', icon: HandHeart, tone: 'deep' },
  { key: 'marriage', icon: Handshake, tone: 'brand' },
] as const satisfies ReadonlyArray<{
  key: string;
  icon: typeof Music;
  tone: MinistryTone;
}>;

export type Ministry = (typeof ministries)[number];

/** Superficies do M3 por tom -- cada par traz o seu `on*` correspondente. */
export const ministryToneStyles: Record<MinistryTone, string> = {
  deep: 'bg-primary text-on-primary',
  brand: 'bg-primary-container text-on-primary-container',
  light: 'bg-secondary-container text-on-secondary-container',
  accent: 'bg-tertiary-container text-on-tertiary-container',
};

/** Marca de agua do icone: a propria cor do conteudo, bem diluida. */
export const ministryWatermarkStyles: Record<MinistryTone, string> = {
  deep: 'text-current/15',
  brand: 'text-current/10',
  light: 'text-current/10',
  accent: 'text-current/10',
};
