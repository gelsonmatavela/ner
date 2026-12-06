import { ArrowLeft, BadgeCheck, CalendarClock, Languages, UserRound } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatMoney } from '@igreja/shared';
import { CrisisNotice } from './crisis-notice';
import { LinkButton } from '@/components/ui/button';
import { MediaPlaceholder } from '@/components/ui/media-placeholder';
import { Link } from '@/i18n/navigation';
import { assertLocale } from '@/i18n/resolve-locale';
import { getCurrentUser } from '@/lib/session';
import { formatWindow, getTherapist } from '@/lib/therapy';

/**
 * Detalhe de um psicologo.
 *
 * Tal como no catalogo, os `params` chegam aqui POR ABRIR e sao abertos dentro
 * do `<Suspense>`: com o `cacheComponents` do Next 16, abri-los na pagina
 * impedia a rota de ser pre-renderizada (ver CLAUDE.md).
 */
interface TherapistDetailLoaderProps {
  params: Promise<{ locale: string; therapistId: string }>;
}

export async function TherapistDetailLoader({ params }: TherapistDetailLoaderProps) {
  const { locale, therapistId } = await params;
  setRequestLocale(assertLocale(locale));

  const [t, psicologo, user] = await Promise.all([
    getTranslations('therapy'),
    getTherapist(therapistId),
    getCurrentUser(),
  ]);

  if (!psicologo) notFound();

  const caminho = `/terapia/${psicologo.id}`;

  return (
    <article className="bg-surface py-10 lg:py-16">
      <div className="container-page">
        <Link
          href="/terapia"
          className="inline-flex items-center gap-2 text-label-large text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t('backToList')}
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <MediaPlaceholder
            src={psicologo.photoUrl}
            alt={psicologo.displayName}
            icon={UserRound}
            tone="tertiary"
            className="aspect-square w-full rounded-lg"
            sizes="(min-width: 1024px) 40vw, 100vw"
          />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-headline-large text-on-surface">{psicologo.displayName}</h1>
              {psicologo.onDuty ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-container px-3 py-1 text-label-medium text-on-tertiary-container">
                  <span className="size-2 rounded-full bg-tertiary" aria-hidden />
                  {t('onDuty')}
                </span>
              ) : null}
            </div>

            {psicologo.headline ? (
              <p className="mt-3 text-body-large text-on-surface-variant">{psicologo.headline}</p>
            ) : null}

            {/* O preco a vista, antes de qualquer botao. Descobri-lo so no fim
                da marcacao seria descobri-lo tarde demais. */}
            <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-display-small text-primary">
                {psicologo.priceCents === 0
                  ? t('price.free')
                  : formatMoney(psicologo.priceCents, { currency: psicologo.currency })}
              </span>
              <span className="text-body-medium text-on-surface-variant">
                {t('sessionLength', { minutes: psicologo.sessionMinutes })}
              </span>
            </p>

            {/* A cedula aparece a vista: quem procura ajuda psicologica tem
                razoes para querer confirmar com quem esta a falar. */}
            {psicologo.licenseRef ? (
              <p className="mt-4 inline-flex items-center gap-2 rounded-sm bg-surface-container px-3 py-2 text-body-small text-on-surface-variant">
                <BadgeCheck className="size-4 text-primary" aria-hidden />
                {t('license', { ref: psicologo.licenseRef })}
              </p>
            ) : null}

            {psicologo.bio ? (
              <div className="mt-6 border-t border-outline-variant pt-6">
                {psicologo.bio.split('\n\n').map((paragrafo, indice) => (
                  <p
                    key={indice}
                    className="mt-4 text-body-large text-on-surface-variant first:mt-0"
                  >
                    {paragrafo}
                  </p>
                ))}
              </div>
            ) : null}

            <dl className="mt-6 flex flex-col gap-4 border-t border-outline-variant pt-6">
              {psicologo.languages.length > 0 ? (
                <div className="flex items-start gap-3">
                  <Languages className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                  <div>
                    <dt className="text-label-medium text-on-surface-variant">{t('languages')}</dt>
                    <dd className="text-body-medium text-on-surface">
                      {psicologo.languages.join(' · ')}
                    </dd>
                  </div>
                </div>
              ) : null}

              {psicologo.availability.length > 0 ? (
                <div className="flex items-start gap-3">
                  <CalendarClock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                  <div>
                    <dt className="text-label-medium text-on-surface-variant">{t('when')}</dt>
                    <dd className="text-body-medium text-on-surface">
                      <ul>
                        {psicologo.availability.map((janela) => (
                          <li key={`${janela.weekday}-${janela.startMinute}`}>
                            {formatWindow(janela)}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1 text-body-small text-on-surface-variant">
                        {t('timezoneNote')}
                      </p>
                    </dd>
                  </div>
                </div>
              ) : null}
            </dl>

            {psicologo.specialties.length > 0 ? (
              <ul className="mt-6 flex flex-wrap gap-2">
                {psicologo.specialties.map((especialidade) => (
                  <li
                    key={especialidade}
                    className="rounded-full bg-secondary-container px-3 py-1.5 text-label-medium text-on-secondary-container"
                  >
                    {especialidade}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-8 flex flex-col gap-3">
              {user ? (
                <LinkButton
                  href={`/terapia/${psicologo.id}/marcar`}
                  variant="filled"
                  className="w-full sm:w-auto sm:min-w-56"
                >
                  {t('book')}
                </LinkButton>
              ) : (
                <>
                  {/* Sem sessao, o botao leva a entrar e traz de volta aqui.
                      Mostrar "Marcar" e so depois travar seria pior. */}
                  <LinkButton
                    href={`/entrar?redirect=${encodeURIComponent(caminho)}`}
                    variant="filled"
                    className="w-full sm:w-auto sm:min-w-56"
                  >
                    {t('loginToBook')}
                  </LinkButton>
                  <p className="text-body-small text-on-surface-variant">{t('loginNote')}</p>
                </>
              )}
            </div>

            <div className="mt-8">
              <CrisisNotice compact />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Esqueleto do detalhe, com a mesma forma para o layout nao saltar. */
export function TherapistDetailSkeleton() {
  return (
    <div className="bg-surface py-10 lg:py-16" aria-hidden>
      <div className="container-page">
        <div className="h-5 w-24 animate-pulse rounded-full bg-surface-container-highest" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <div className="aspect-square w-full animate-pulse rounded-lg bg-surface-container-highest" />
          <div className="flex flex-col gap-4">
            <div className="h-10 w-2/3 animate-pulse rounded-sm bg-surface-container-highest" />
            <div className="h-5 w-full animate-pulse rounded-sm bg-surface-container" />
            <div className="h-5 w-3/4 animate-pulse rounded-sm bg-surface-container" />
            <div className="mt-6 h-10 w-56 animate-pulse rounded-full bg-surface-container-highest" />
          </div>
        </div>
      </div>
    </div>
  );
}
