import type { Metadata } from 'next';
import { Info } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProductCard } from '@/components/cards/product-card';
import { productCategories, products } from '@/config/products';
import { PageHero } from '@/components/ui/page-hero';
import { Stagger, StaggerItem } from '@/components/ui/motion';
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

          <div className="flex flex-col gap-12">
            {productCategories.map((category) => {
              const items = products.filter((product) => product.category === category);
              if (items.length === 0) return null;

              return (
                <div key={category}>
                  <h2 className="text-headline-small text-on-surface">
                    {t(`categories.${category}` as 'categories.books')}
                  </h2>

                  <Stagger className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {items.map((product) => (
                      <StaggerItem key={product.key} className="min-w-0">
                        <ProductCard product={product} />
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
