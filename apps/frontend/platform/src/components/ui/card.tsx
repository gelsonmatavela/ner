import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Cartoes do M3.
 *
 *   elevated -> superficie baixa + elevacao 1 (sobe para 2 no hover)
 *   filled   -> container mais alto, sem sombra
 *   outlined -> superficie com contorno de 1dp
 *
 * Canto medio (12dp) em todas as variantes, como manda a norma.
 */
export type CardVariant = 'elevated' | 'filled' | 'outlined';

const variants: Record<CardVariant, string> = {
  elevated: 'bg-surface-container-low shadow-level1',
  filled: 'bg-surface-container-highest',
  outlined: 'border border-outline-variant bg-surface',
};

const interactiveVariants: Record<CardVariant, string> = {
  elevated: 'hover:shadow-level2',
  filled: '',
  outlined: 'hover:border-outline',
};

interface CardProps {
  variant?: CardVariant;
  /** Acrescenta camada de estado e transicao -- usar quando o cartao e clicavel. */
  interactive?: boolean;
  className?: string;
  children: ReactNode;
}

export function Card({ variant = 'outlined', interactive, className, children }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-md text-on-surface transition-shadow duration-200',
        variants[variant],
        interactive && cn('state-layer', interactiveVariants[variant]),
        className,
      )}
    >
      {children}
    </div>
  );
}
