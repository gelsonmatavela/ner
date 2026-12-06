import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Paginated } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * Paginacao por links e nao por botoes.
 *
 * Assim cada pagina tem um URL proprio: da para a abrir noutro separador,
 * guardar nos favoritos e voltar atras no browser. Com botoes e estado no
 * cliente, o "voltar" saltava a lista inteira e a pessoa perdia o sitio onde
 * estava -- que numa tabela de 400 encomendas custa a tarde.
 */
interface PaginationProps {
  meta: Paginated<unknown>['meta'];
  /** Caminho da pagina, sem query. Ex.: "/encomendas". */
  basePath: string;
  /** Filtros a manter ao mudar de pagina. */
  params?: Record<string, string | undefined>;
}

function hrefFor(basePath: string, params: Record<string, string | undefined>, page: number) {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor) busca.set(chave, valor);
  }
  if (page > 1) busca.set('page', String(page));
  const texto = busca.toString();
  return texto ? `${basePath}?${texto}` : basePath;
}

const seta =
  'state-layer inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant';

export function Pagination({ meta, basePath, params = {} }: PaginationProps) {
  // Uma pagina so: nao ha nada para navegar, e a barra so ocuparia espaco.
  if (meta.totalPages <= 1) return null;

  const primeiro = (meta.page - 1) * meta.pageSize + 1;
  const ultimo = Math.min(meta.page * meta.pageSize, meta.total);

  return (
    <nav
      className="flex items-center justify-between gap-4 px-4 py-2 sm:px-5"
      aria-label="Paginacao"
    >
      <p className="text-body-small text-on-surface-variant">
        {primeiro}–{ultimo} de {meta.total}
      </p>

      <div className="flex items-center gap-1">
        {meta.hasPrevious ? (
          <Link
            href={hrefFor(basePath, params, meta.page - 1)}
            className={seta}
            aria-label="Pagina anterior"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
        ) : (
          <span className={cn(seta, 'opacity-38')} aria-hidden>
            <ChevronLeft className="size-5" />
          </span>
        )}

        <span className="px-2 text-body-small text-on-surface-variant">
          {meta.page} / {meta.totalPages}
        </span>

        {meta.hasNext ? (
          <Link
            href={hrefFor(basePath, params, meta.page + 1)}
            className={seta}
            aria-label="Pagina seguinte"
          >
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        ) : (
          <span className={cn(seta, 'opacity-38')} aria-hidden>
            <ChevronRight className="size-5" />
          </span>
        )}
      </div>
    </nav>
  );
}
