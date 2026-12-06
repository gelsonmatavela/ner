import { PackageOpen } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CatalogCard } from './catalog-card';
import { Card } from '@/components/ui/card';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { listCatalogSafe } from '@/lib/catalog';
import type { RevenueSource } from '@/lib/types';

/**
 * Grelha de uma seccao do catalogo, vinda da API.
 *
 * Usa `listCatalogSafe`: se o backend nao responder, a seccao fica vazia em
 * vez de derrubar a pagina. O site e sobretudo uma igreja a apresentar-se --
 * a loja em baixo nao pode levar atras a morada e os horarios dos cultos.
 */
interface CatalogGridProps {
  source: RevenueSource;
  icon: LucideIcon;
  emptyLabel: string;
}

export async function CatalogGrid({ source, icon, emptyLabel }: CatalogGridProps) {
  const itens = await listCatalogSafe(source);

  if (itens.length === 0) {
    return (
      <Card variant="outlined" className="p-10 text-center">
        <PackageOpen className="mx-auto size-12 text-on-surface-variant" aria-hidden />
        <p className="mt-4 text-body-large text-on-surface-variant">{emptyLabel}</p>
      </Card>
    );
  }

  return (
    <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {itens.map((item) => (
        <StaggerItem key={item.id} className="min-w-0">
          <CatalogCard item={item} icon={icon} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}

/** Esqueleto enquanto a grelha carrega, para o layout nao saltar. */
export function CatalogGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 4 }, (_, indice) => (
        <div
          key={indice}
          className="h-80 animate-pulse rounded-md border border-outline-variant bg-surface-container"
        />
      ))}
    </div>
  );
}
