import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Chip do M3 (variante assist/filter em repouso).
 *
 * Altura 32dp, canto pequeno (8dp), rotulo em label-large. Quando `selected`,
 * passa a preenchido com secondary-container, tal como a norma descreve para o
 * estado seleccionado.
 */
interface ChipProps {
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  tone?: 'neutral' | 'tertiary';
  className?: string;
}

export function Chip({ label, icon: Icon, selected, tone = 'neutral', className }: ChipProps) {
  const selectedStyles =
    tone === 'tertiary'
      ? 'bg-tertiary-container text-on-tertiary-container'
      : 'bg-secondary-container text-on-secondary-container';

  return (
    <span
      className={cn(
        // `w-fit` e `self-start`: dentro de cartoes em coluna, o span esticava
        // a toda a largura por causa do align-items: stretch do flex.
        'inline-flex h-8 w-fit shrink-0 self-start items-center gap-1.5 rounded-sm px-3 text-label-large',
        selected ? selectedStyles : 'border border-outline text-on-surface-variant',
        className,
      )}
    >
      {Icon ? <Icon className="size-[18px]" aria-hidden /> : null}
      {label}
    </span>
  );
}
