import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Icon button do M3: alvo de 40dp, canto completo, icone de 24dp e camada de
 * estado. As variantes seguem a norma (standard, filled, tonal, outlined).
 */
export type IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined';

const variants: Record<IconButtonVariant, string> = {
  standard: 'text-on-surface-variant',
  filled: 'bg-primary text-on-primary',
  tonal: 'bg-secondary-container text-on-secondary-container',
  outlined: 'border border-outline text-on-surface-variant',
};

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  /** Obrigatorio: o botao so tem icone. */
  'aria-label': string;
}

export function IconButton({
  variant = 'standard',
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      className={cn(
        'state-layer inline-flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-6',
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
