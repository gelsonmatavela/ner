'use client';

import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * FAB do M3.
 *
 * Tamanhos da norma: small 40dp (canto md), normal 56dp (canto lg).
 * Cor por defeito: primary-container, como a norma recomenda.
 */
interface FabProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  size?: 'small' | 'normal';
  tone?: 'primary' | 'tertiary';
  'aria-label': string;
}

export function Fab({
  icon: Icon,
  size = 'normal',
  tone = 'primary',
  className,
  ...props
}: FabProps) {
  return (
    <button
      className={cn(
        'state-layer inline-flex items-center justify-center shadow-level3 transition-shadow duration-200 hover:shadow-level4',
        size === 'small' ? 'size-10 rounded-md' : 'size-14 rounded-lg',
        tone === 'tertiary'
          ? 'bg-tertiary-container text-on-tertiary-container'
          : 'bg-primary-container text-on-primary-container',
        className,
      )}
      {...props}
    >
      <Icon className={size === 'small' ? 'size-6' : 'size-6'} aria-hidden />
    </button>
  );
}
