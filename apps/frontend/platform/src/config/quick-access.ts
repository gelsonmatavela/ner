import type { Route } from 'next';
import { CalendarDays, Clock, HandHeart, Play } from 'lucide-react';

/** Os quatro atalhos que ficam por baixo do hero. */
export const quickAccessItems = [
  { key: 'services', icon: Clock, href: '/sobre#horarios' },
  { key: 'events', icon: CalendarDays, href: '/eventos' },
  { key: 'watch', icon: Play, href: '/conteudo' },
  { key: 'give', icon: HandHeart, href: '/doar' },
] as const satisfies ReadonlyArray<{
  key: string;
  icon: typeof Clock;
  href: Route | `${Route}#${string}`;
}>;

export type QuickAccessItem = (typeof quickAccessItems)[number];
