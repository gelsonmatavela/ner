import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EventCard } from '@/components/cards/event-card';
import { events, type EventItem } from '@/config/events';
import { PageHero } from '@/components/ui/page-hero';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/eventos'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.events' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function EventsPage({ params }: PageProps<'/[locale]/eventos'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'events' });
  const tImages = await getTranslations({ locale, namespace: 'images' });

  // Tipo alargado de proposito: a lista vem de um ficheiro de configuracao
  // hoje, mas vira da API -- o estado vazio tem de existir desde ja.
  const upcoming: ReadonlyArray<EventItem> = events;

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/conferencia-multidao.jpg"
        imageAlt={tImages('events')}
      />

      <section className="bg-surface-container-low py-16 lg:py-24">
        <div className="container-page">
          {upcoming.length === 0 ? (
            <p className="rounded-md border border-outline-variant bg-surface p-10 text-center text-on-surface-variant">
              {t('noEvents')}
            </p>
          ) : (
            <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((event) => (
                <StaggerItem key={event.key} className="min-w-0">
                  <EventCard event={event} featured={event.featured} />
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>
      </section>
    </>
  );
}
