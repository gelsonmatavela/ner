import type { LucideIcon } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CatalogDetail } from './catalog-detail';
import { assertLocale } from '@/i18n/resolve-locale';
import { getCatalogItem, SECTIONS, type Section } from '@/lib/catalog';

/**
 * Carrega o artigo e desenha o detalhe.
 *
 * Existe separado da pagina por causa do `cacheComponents` do Next 16: tudo o
 * que depende do pedido tem de viver dentro de uma fronteira `<Suspense>`.
 * Isso inclui os `params` -- o slug so se sabe quando alguem pede a pagina --
 * e e por isso que a promessa chega aqui por abrir, em vez de a pagina lhe
 * fazer `await` por fora e deixar de poder ser pre-renderizada.
 */
interface CatalogDetailLoaderProps {
  /** Os `params` da pagina, por abrir. Abrem-se AQUI, dentro do `<Suspense>`. */
  params: Promise<{ locale: string; slug: string }>;
  /** De que seccao vem -- da o caminho de volta e o nome traduzido. */
  section: Section;
  /** Icone de fundo quando o artigo nao tem fotografia. */
  icon: LucideIcon;
}

export async function CatalogDetailLoader({ params, section, icon }: CatalogDetailLoaderProps) {
  const { locale, slug } = await params;
  setRequestLocale(assertLocale(locale));

  const [t, item] = await Promise.all([getTranslations('catalog'), getCatalogItem(slug)]);
  if (!item || !item.active) notFound();

  return (
    <CatalogDetail
      item={item}
      backHref={SECTIONS[section].path}
      backLabel={t(`sections.${section}` as 'sections.shop')}
      icon={icon}
    />
  );
}

/** Esqueleto do detalhe, com a mesma forma para o layout nao saltar. */
export function CatalogDetailSkeleton() {
  return (
    <div className="bg-surface py-10 lg:py-16" aria-hidden>
      <div className="container-page">
        <div className="h-5 w-24 animate-pulse rounded-full bg-surface-container-highest" />
        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="aspect-4/3 w-full animate-pulse rounded-lg bg-surface-container-highest" />
          <div className="flex flex-col gap-4">
            <div className="h-10 w-3/4 animate-pulse rounded-sm bg-surface-container-highest" />
            <div className="h-5 w-full animate-pulse rounded-sm bg-surface-container" />
            <div className="h-5 w-2/3 animate-pulse rounded-sm bg-surface-container" />
            <div className="mt-4 h-12 w-40 animate-pulse rounded-sm bg-surface-container-highest" />
            <div className="mt-6 h-10 w-56 animate-pulse rounded-full bg-surface-container-highest" />
          </div>
        </div>
      </div>
    </div>
  );
}
