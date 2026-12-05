import type { Metadata } from 'next';
import { Info } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SermonCard } from '@/components/cards/sermon-card';
import { sermons, sermonSeries } from '@/config/sermons';
import { PageHero } from '@/components/ui/page-hero';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/conteudo'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.content' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function ContentPage({ params }: PageProps<'/[locale]/conteudo'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'sermons' });
  const tImages = await getTranslations({ locale, namespace: 'images' });

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/palco-louvor.jpg"
        imageAlt={tImages('content')}
      />

      <section className="bg-surface-container-low py-16 lg:py-24">
        <div className="container-page">
          <p className="mb-8 flex items-start gap-3 rounded-md border border-outline-variant bg-surface p-5 text-body-medium text-on-surface-variant">
            <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            {t('notAvailableNote')}
          </p>

          {/* Agrupado por serie -- e assim que as pessoas procuram as mensagens. */}
          <div className="flex flex-col gap-12">
            {sermonSeries.map((series) => {
              const items = sermons.filter((sermon) => sermon.seriesKey === series);
              if (items.length === 0) return null;

              return (
                <div key={series}>
                  <h2 className="text-headline-small text-on-surface">
                    {t(`series.${series}` as 'series.stewardship')}
                  </h2>

                  <Stagger className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {items.map((sermon) => (
                      <StaggerItem key={sermon.key} className="min-w-0">
                        <SermonCard sermon={sermon} />
                      </StaggerItem>
                    ))}
                  </Stagger>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
