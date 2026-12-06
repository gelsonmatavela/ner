import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Cartao do painel.
 *
 * Uma variante so, ao contrario da Platform, que tem tres. Aqui o cartao nao
 * esta a competir pela atencao de ninguem: e a moldura de uma tabela ou de um
 * numero. Contorno de 1dp sobre a superficie, canto medio, sem sombra -- a
 * profundidade do M3 vem dos niveis de superficie, nao de sombras empilhadas.
 */
interface CardProps {
  className?: string;
  children: ReactNode;
}

export function Card({ className, children }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-md border border-outline-variant bg-surface text-on-surface',
        className,
      )}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  /** Uma linha a explicar o que a pessoa esta a ver, quando nao for obvio. */
  description?: string;
  /** Accao a direita do titulo: um botao, um filtro. */
  action?: ReactNode;
}

export function CardHeader({ title, description, action }: CardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-title-medium text-on-surface">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-body-small text-on-surface-variant">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
