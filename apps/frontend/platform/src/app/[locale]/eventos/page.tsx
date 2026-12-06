import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/ui/page-hero';
import { Ticket } from 'lucide-react';
import { CatalogGrid, CatalogGridSkeleton } from '@/components/catalog/catalog-grid';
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
          {/* Vem da base de dados: lugares e inscricoes reais. */}
          <Suspense fallback={<CatalogGridSkeleton />}>
            <CatalogGrid source="EVENT_TICKET" icon={Ticket} emptyLabel={t('empty')} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
