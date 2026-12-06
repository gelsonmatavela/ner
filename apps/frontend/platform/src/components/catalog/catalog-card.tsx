import type { LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatMoney } from '@igreja/shared';
import { AvailabilityBadge } from './availability-badge';
import { Card } from '@/components/ui/card';
import { MediaPlaceholder } from '@/components/ui/media-placeholder';
import { Link } from '@/i18n/navigation';
import { catalogPath } from '@/lib/catalog';
import type { CatalogItem } from '@/lib/types';

/**
 * Cartao de um artigo numa listagem.
 *
 * O cartao inteiro e o link -- nao so o titulo nem so o botao. Num telemovel,
 * acertar num alvo pequeno e a diferenca entre comprar e desistir.
 *
 * A disponibilidade aparece aqui e nao so no detalhe: quem esta a comparar
 * tres artigos precisa de ver qual esta esgotado antes de abrir os tres.
 */
interface CatalogCardProps {
  item: CatalogItem;
  icon: LucideIcon;
}

export function CatalogCard({ item, icon }: CatalogCardProps) {
  const t = useTranslations('catalog');
  const gratuito = item.priceCents === 0;

  return (
    <Card variant="outlined" interactive className="flex h-full flex-col overflow-hidden">
      <Link href={catalogPath(item)} className="flex h-full flex-col">
        <MediaPlaceholder
          src={item.imageUrl}
          alt={item.name}
          icon={icon}
          tone="primary"
          className="aspect-4/3 w-full"
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        />

        <div className="flex flex-1 flex-col p-5">
          <h3 className="text-title-medium text-on-surface">{item.name}</h3>

          {item.summary ? (
            <p className="mt-2 line-clamp-2 text-body-small text-on-surface-variant">
              {item.summary}
            </p>
          ) : null}

          {/* `mt-auto` empurra o preco para o fundo: numa grelha, os precos
              ficam alinhados mesmo com resumos de alturas diferentes. */}
          <div className="mt-auto pt-4">
            <AvailabilityBadge availability={item.availability} />
            <p className="mt-3 text-title-large text-primary">
              {gratuito ? t('free') : formatMoney(item.priceCents, { currency: item.currency })}
            </p>
          </div>
        </div>
      </Link>
    </Card>
  );
}
