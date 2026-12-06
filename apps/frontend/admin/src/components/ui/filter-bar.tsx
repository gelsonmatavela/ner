import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button';

/**
 * Barra de filtros.
 *
 * Um `<form method="get">` e nao estado no cliente: os filtros ficam no URL,
 * a pagina funciona sem JavaScript e uma lista filtrada pode ser enviada a
 * alguem por link -- "olha estas, as que estao por pagar" e um endereco, nao
 * uma sequencia de cliques a explicar.
 *
 * Nao leva `page`: mudar de filtro volta sempre a primeira pagina. Manter a
 * pagina 7 ao trocar o filtro mostrava uma tabela vazia a quem acabou de
 * reduzir a lista a tres linhas.
 */
export function FilterBar({ action, children }: { action: string; children: ReactNode }) {
  return (
    <form
      method="get"
      action={action}
      className="flex flex-wrap items-end gap-3 border-b border-outline-variant px-4 py-3 sm:px-5"
    >
      {children}
      <Button type="submit" variant="outlined" className="h-12">
        <SlidersHorizontal className="size-4" aria-hidden />
        Aplicar
      </Button>
    </form>
  );
}

/** Um filtro: rotulo pequeno por cima do campo, para a barra nao crescer. */
export function FilterField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-[10rem] flex-col gap-1">
      <label htmlFor={htmlFor} className="text-label-medium text-on-surface-variant">
        {label}
      </label>
      {children}
    </div>
  );
}
