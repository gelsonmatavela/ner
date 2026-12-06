import { UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatMoney } from '@igreja/shared';
import { Card } from '@/components/ui/card';
import { MediaPlaceholder } from '@/components/ui/media-placeholder';
import { Link } from '@/i18n/navigation';
import type { Therapist } from '@/lib/types';

/**
 * Cartao de um psicologo na listagem.
 *
 * Mostra a cedula profissional de propria vontade. Quem procura ajuda
 * psicologica tem razoes para desconfiar de quem nao se identifica, e a igreja
 * nao ganha nada em esconder credenciais de voluntarios que as tem.
 */
export function TherapistCard({ therapist }: { therapist: Therapist }) {
  const t = useTranslations('therapy');

  return (
    <Card variant="outlined" interactive className="flex h-full flex-col overflow-hidden">
      <Link href={`/terapia/${therapist.id}`} className="flex h-full flex-col">
        <MediaPlaceholder
          src={therapist.photoUrl}
          alt={therapist.displayName}
          icon={UserRound}
          tone="tertiary"
          className="aspect-square w-full"
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        />

        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-title-medium text-on-surface">{therapist.displayName}</h3>
            {therapist.onDuty ? <OnDutyDot label={t('onDuty')} /> : null}
          </div>

          {therapist.headline ? (
            <p className="mt-2 line-clamp-2 text-body-small text-on-surface-variant">
              {therapist.headline}
            </p>
          ) : null}

          {therapist.specialties.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {therapist.specialties.slice(0, 3).map((especialidade) => (
                <li
                  key={especialidade}
                  className="rounded-full bg-secondary-container px-2.5 py-1 text-label-small text-on-secondary-container"
                >
                  {especialidade}
                </li>
              ))}
            </ul>
          ) : null}

          {/* O preco aparece ja na listagem: quem esta a comparar precisa de
              saber quanto custa cada um antes de abrir quatro perfis. */}
          <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-4">
            <span className="text-title-small text-primary">
              {therapist.priceCents === 0
                ? t('price.free')
                : formatMoney(therapist.priceCents, { currency: therapist.currency })}
            </span>
            <span className="text-body-small text-on-surface-variant">
              {t('sessionLength', { minutes: therapist.sessionMinutes })}
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
}

/** Sinal de que esta de servico agora. Nunca so a cor -- leva texto. */
function OnDutyDot({ label }: { label: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-tertiary-container px-2.5 py-1 text-label-small text-on-tertiary-container">
      <span className="size-2 rounded-full bg-tertiary" aria-hidden />
      {label}
    </span>
  );
}
