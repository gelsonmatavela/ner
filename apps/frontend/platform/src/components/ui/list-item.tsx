import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * List item do M3: icone a esquerda dentro de um container, titulo em
 * body-large e texto de apoio em body-medium sobre on-surface-variant.
 */
interface ListItemProps {
  icon?: LucideIcon;
  headline: ReactNode;
  supporting?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}

export function ListItem({ icon: Icon, headline, supporting, trailing, className }: ListItemProps) {
  return (
    <div className={cn('flex items-start gap-4 py-3', className)}>
      {Icon ? (
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
          <Icon className="size-5" aria-hidden />
        </span>
      ) : null}

      <div className="min-w-0 flex-1">
        <p className="text-body-large text-on-surface">{headline}</p>
        {supporting ? (
          <p className="mt-0.5 text-body-medium text-on-surface-variant">{supporting}</p>
        ) : null}
      </div>

      {trailing ? (
        <div className="shrink-0 text-label-large text-on-surface-variant">{trailing}</div>
      ) : null}
    </div>
  );
}

/** Divisoria de 1dp do M3. */
export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-t border-outline-variant', className)} />;
}
