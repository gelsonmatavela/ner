import { cn } from '@/lib/utils';

/**
 * Indicador de progresso linear determinado (M3): 4dp de altura, cantos
 * completos, indicador sobre uma pista em secondary-container.
 */
interface LinearProgressProps {
  value: number;
  label: string;
  tone?: 'primary' | 'tertiary';
  className?: string;
}

export function LinearProgress({ value, label, tone = 'primary', className }: LinearProgressProps) {
  const percent = Math.max(0, Math.min(100, value));

  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-1 w-full overflow-hidden rounded-full bg-secondary-container', className)}
    >
      <div
        className={cn('h-full rounded-full', tone === 'tertiary' ? 'bg-tertiary' : 'bg-primary')}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
