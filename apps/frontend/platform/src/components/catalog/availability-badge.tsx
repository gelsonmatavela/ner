import { AlertTriangle, Check, PackageX, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Availability } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * O que ainda da para levar, em palavras.
 *
 * O numero sozinho ("3") nao diz nada; "Restam 3 lugares" diz. E quando resta
 * pouco, a cor muda -- o aviso tem de ser visivel antes de a pessoa escolher a
 * quantidade, nao depois de o pagamento falhar.
 *
 * Abaixo deste limiar o aviso passa a ser de urgencia. Cinco e o ponto em que
 * "ha poucos" deixa de ser uma impressao e passa a ser uma decisao.
 */
const LIMIAR_URGENCIA = 5;

interface AvailabilityBadgeProps {
  availability: Availability;
  /** `full` mostra tambem a explicacao; `compact` so a linha. */
  variant?: 'compact' | 'full';
  className?: string;
}

export function AvailabilityBadge({
  availability,
  variant = 'compact',
  className,
}: AvailabilityBadgeProps) {
  const t = useTranslations('catalog');
  const { kind, remaining, total, soldOut } = availability;

  if (soldOut) {
    return (
      <div className={cn('flex flex-col gap-1', className)}>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-error-container px-3 py-1 text-label-medium text-on-error-container">
          <PackageX className="size-4" aria-hidden />
          {kind === 'SEATS' ? t('seats.soldOut') : t('stock.soldOut')}
        </span>
        {variant === 'full' ? (
          <p className="text-body-small text-on-surface-variant">
            {kind === 'SEATS' ? t('seats.soldOutHint') : t('stock.soldOutHint')}
          </p>
        ) : null}
      </div>
    );
  }

  if (kind === 'UNLIMITED' || remaining === null) {
    return (
      <span
        className={cn(
          'inline-flex w-fit items-center gap-2 rounded-full bg-secondary-container px-3 py-1 text-label-medium text-on-secondary-container',
          className,
        )}
      >
        <Check className="size-4" aria-hidden />
        {t('unlimited')}
      </span>
    );
  }

  const urgente = remaining <= LIMIAR_URGENCIA;
  const Icone = kind === 'SEATS' ? Users : Check;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <span
        className={cn(
          'inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-label-medium',
          urgente
            ? 'bg-tertiary-container text-on-tertiary-container'
            : 'bg-secondary-container text-on-secondary-container',
        )}
      >
        {urgente ? (
          <AlertTriangle className="size-4" aria-hidden />
        ) : (
          <Icone className="size-4" aria-hidden />
        )}
        {kind === 'SEATS'
          ? urgente
            ? t('seats.low', { count: remaining })
            : t('seats.available', { count: remaining, total: total ?? remaining })
          : urgente
            ? t('stock.low', { count: remaining })
            : t('stock.available', { count: remaining })}
      </span>

      {variant === 'full' && kind === 'SEATS' ? (
        <p className="text-body-small text-on-surface-variant">{t('seats.counted')}</p>
      ) : null}
    </div>
  );
}
