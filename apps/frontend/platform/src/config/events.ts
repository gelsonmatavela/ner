/**
 * Eventos.
 *
 * CONTEUDO DE DEMONSTRACAO. Quando a fase 5 do backend entrar (eventos,
 * bilhetes e RSVP), esta lista passa a vir de GET /v1/churches/:id/events e o
 * `EventItem` abaixo deve espelhar o DTO da API.
 *
 * Datas em ISO 8601; a formatacao por idioma e feita no componente.
 * Precos em CENTAVOS (regra do projecto: dinheiro nunca e decimal).
 */
export type EventCategory = 'worship' | 'conference' | 'community' | 'training';

export const events = [
  {
    key: 'christmasNight',
    slug: 'noite-de-natal',
    startsAt: '2026-12-24T19:00:00+02:00',
    endsAt: '2026-12-24T22:00:00+02:00',
    category: 'worship',
    locationKey: 'mainTemple',
    priceCents: 0,
    capacity: 800,
    featured: true,
    image: null,
  },
  {
    key: 'newYearVigil',
    slug: 'vigilia-de-fim-de-ano',
    startsAt: '2026-12-31T21:00:00+02:00',
    endsAt: '2027-01-01T01:00:00+02:00',
    category: 'worship',
    locationKey: 'mainTemple',
    priceCents: 0,
    capacity: 800,
    featured: true,
    image: null,
  },
  {
    key: 'youthConference',
    slug: 'conferencia-da-juventude',
    startsAt: '2027-01-16T08:30:00+02:00',
    endsAt: '2027-01-17T17:00:00+02:00',
    category: 'conference',
    locationKey: 'mainTemple',
    priceCents: 25000,
    capacity: 400,
    featured: true,
    image: null,
  },
  {
    key: 'communityDay',
    slug: 'dia-da-comunidade',
    startsAt: '2027-02-07T08:00:00+02:00',
    endsAt: '2027-02-07T14:00:00+02:00',
    category: 'community',
    locationKey: 'courtyard',
    priceCents: 0,
    capacity: 300,
    featured: false,
    image: null,
  },
  {
    key: 'leadershipTraining',
    slug: 'formacao-de-lideres',
    startsAt: '2027-02-21T09:00:00+02:00',
    endsAt: '2027-02-21T16:00:00+02:00',
    category: 'training',
    locationKey: 'annex',
    priceCents: 50000,
    capacity: 120,
    featured: false,
    image: null,
  },
  {
    key: 'marriageRetreat',
    slug: 'retiro-de-casais',
    startsAt: '2027-03-13T07:00:00+02:00',
    endsAt: '2027-03-15T16:00:00+02:00',
    category: 'community',
    locationKey: 'offsite',
    priceCents: 350000,
    capacity: 60,
    featured: false,
    image: null,
  },
] as const satisfies ReadonlyArray<{
  key: string;
  slug: string;
  startsAt: string;
  endsAt: string;
  category: EventCategory;
  locationKey: string;
  priceCents: number;
  capacity: number;
  featured: boolean;
  image: string | null;
}>;

export type EventItem = (typeof events)[number];

export const eventCategories = [
  'worship',
  'conference',
  'community',
  'training',
] as const satisfies ReadonlyArray<EventCategory>;

/** Chip de categoria: containers do M3. */
export const eventCategoryStyles: Record<EventCategory, string> = {
  worship: 'bg-secondary-container text-on-secondary-container',
  conference: 'bg-tertiary-container text-on-tertiary-container',
  community: 'bg-primary-container text-on-primary-container',
  training: 'bg-surface-container-highest text-on-surface-variant',
};

export function findEventBySlug(slug: string): EventItem | undefined {
  return events.find((event) => event.slug === slug);
}

/** Ordem cronologica, destacados primeiro. */
export const featuredEvents = events.filter((event) => event.featured);
