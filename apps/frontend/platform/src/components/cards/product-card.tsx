import { formatMoney } from '@igreja/shared';
import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Product } from '@/config/products';
import { LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MediaPlaceholder, type MediaTone } from '@/components/ui/media-placeholder';
import { cn } from '@/lib/utils';

const toneByCategory: Record<Product['category'], MediaTone> = {
  books: 'primary',
  apparel: 'secondary',
  crafts: 'tertiary',
  food: 'surface',
};

export function ProductCard({ product }: { product: Product }) {
  const t = useTranslations('store');
  const title = t(`items.${product.key}.title` as 'items.devotional.title');

  return (
    <Card variant="elevated" className="flex h-full flex-col overflow-hidden">
      <MediaPlaceholder
        src={product.image}
        alt={title}
        icon={ShoppingBag}
        tone={toneByCategory[product.category]}
        className="aspect-4/3 w-full"
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
      />

      <div className="flex flex-1 flex-col p-4">
        <span className="text-label-large text-tertiary">
          {t(`categories.${product.category}` as 'categories.books')}
        </span>

        <h3 className="mt-1.5 text-title-medium text-on-surface">{title}</h3>
        <p className="mt-1.5 flex-1 text-body-medium text-on-surface-variant">
          {t(`items.${product.key}.description` as 'items.devotional.description')}
        </p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span
            className={cn(
              'text-title-medium',
              product.inStock ? 'text-on-surface' : 'text-on-surface-variant line-through',
            )}
          >
            {formatMoney(product.priceCents)}
          </span>

          {product.inStock ? (
            <LinkButton href="/contactos" variant="tonal">
              {t('buy')}
            </LinkButton>
          ) : (
            <span className="rounded-sm bg-surface-container-highest px-3 py-1.5 text-label-large text-on-surface-variant">
              {t('outOfStock')}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
