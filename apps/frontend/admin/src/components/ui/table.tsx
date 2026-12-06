import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Tabela de dados.
 *
 * Primitivas finas e nao um componente de tabela configuravel: cada lista do
 * painel tem colunas diferentes, e uma abstraccao "DataTable<T>" com
 * definicoes de coluna acabaria por ter mais codigo do que as seis tabelas
 * que ia servir -- e seria mais dificil de ler do que o `<td>` que substitui.
 *
 * A moldura trata do unico problema real que todas partilham: numa tabela com
 * seis colunas, um telemovel nao tem largura nenhuma. Por isso rola na
 * horizontal dentro da sua caixa, em vez de empurrar a pagina inteira.
 */
export function TableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[44rem] border-collapse text-body-medium">{children}</table>
    </div>
  );
}

export function Th({
  children,
  align = 'left',
  className,
}: {
  /** Opcional: a coluna das accoes nao tem cabecalho para mostrar. */
  children?: ReactNode;
  align?: 'left' | 'right';
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        'border-b border-outline-variant px-4 py-2.5 text-label-medium font-medium text-on-surface-variant',
        align === 'right' ? 'text-right' : 'text-left',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
  money,
}: {
  /** Opcional: as celulas vazias de uma linha de totais nao tem conteudo. */
  children?: ReactNode;
  className?: string;
  /** Coluna de dinheiro: alinhada a direita e com digitos de largura fixa. */
  money?: boolean;
}) {
  return (
    <td
      className={cn(
        'border-b border-outline-variant px-4 py-3 align-middle text-on-surface',
        money && 'cell-money',
        className,
      )}
    >
      {children}
    </td>
  );
}

export function Tr({ children }: { children: ReactNode }) {
  return <tr className="transition-colors hover:bg-surface-container-low">{children}</tr>;
}
