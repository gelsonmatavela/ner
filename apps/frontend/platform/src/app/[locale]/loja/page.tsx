import type { Metadata } from 'next';
import { Info } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { ShoppingBag } from 'lucide-react';
import { CatalogGrid, CatalogGridSkeleton } from '@/components/catalog/catalog-grid';
import { PageHero } from '@/components/ui/page-hero';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({ params }: PageProps<'/[locale]/loja'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.store' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function StorePage({ params }: PageProps<'/[locale]/loja'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'store' });
  const tImages = await getTranslations({ locale, namespace: 'images' });

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/multidao-maos-ceu.jpg"
        imageAlt={tImages('store')}
      />

      <section className="bg-surface-container-low py-16 lg:py-24">
        <div className="container-page">
          <p className="mb-8 flex items-start gap-3 rounded-md border border-outline-variant bg-surface p-5 text-body-medium text-on-surface-variant">
            <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            {t('orderNote')}
          </p>

          {/* Vem da base de dados: preco, stock e esgotados reais. A grelha
              fica em Suspense para a pagina abrir sem esperar pela API. */}
          <Suspense fallback={<CatalogGridSkeleton />}>
            <CatalogGrid source="PRODUCT" icon={ShoppingBag} emptyLabel={t('empty')} />
          </Suspense>
        </div>
      </section>
    </>
  );
}
