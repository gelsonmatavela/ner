import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { formatMoney } from '@igreja/shared';
import { BuyForm } from './buy-form';
import { AvailabilityBadge } from './availability-badge';
import { LinkButton } from '@/components/ui/button';
import { MediaPlaceholder } from '@/components/ui/media-placeholder';
import { Link } from '@/i18n/navigation';
import { catalogPath, hasEnded } from '@/lib/catalog';
import { getCurrentUser } from '@/lib/session';
import type { CatalogItem } from '@/lib/types';
import { BASIS_POINTS_TOTAL } from '@igreja/shared';

/**
 * Pagina de detalhe de qualquer coisa que a igreja oferece.
 *
 * Um so componente para a loja, os eventos, os cursos e o conteudo: o que
 * muda entre eles e o rotulo do botao e os campos que fazem sentido mostrar
 * (um livro nao tem hora, um retiro tem). Separar em quatro paginas quase
 * iguais seria garantir que tres delas ficavam por actualizar.
 */
interface CatalogDetailProps {
  item: CatalogItem;
  /** Para onde volta a seta: a listagem da seccao. */
  backHref: string;
  backLabel: string;
  /** Icone de fundo quando o artigo nao tem fotografia. */
  icon: LucideIcon;
}

const ACTION_KEY = {
  PRODUCT: 'buy',
  DIGITAL: 'download',
  EVENT_TICKET: 'reserve',
  COURSE: 'enrol',
} as const;

export async function CatalogDetail({ item, backHref, backLabel, icon }: CatalogDetailProps) {
  const t = await getTranslations('catalog');
  const user = await getCurrentUser();

  const gratuito = item.priceCents === 0;
  const terminou = hasEnded(item);
  const caminho = catalogPath(item);

  // Gratuito ainda assim passa pelo mesmo caminho: a inscricao ocupa lugar,
  // e por isso continua a precisar de conta e de registo.
  const accao = gratuito
    ? item.source === 'EVENT_TICKET' || item.source === 'COURSE'
      ? t('register')
      : t('buy')
    : t(ACTION_KEY[item.source as keyof typeof ACTION_KEY] ?? 'buy');

  // A parte do artista so se mostra quando existe -- e o que torna visivel a
  // promessa de que a musica se divide com quem a fez.
  const parteArtista = item.splitRules.find((rule) => rule.basisPoints < BASIS_POINTS_TOTAL);

  return (
    <article className="bg-surface py-10 lg:py-16">
      <div className="container-page">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-label-large text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {backLabel}
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <MediaPlaceholder
            src={item.imageUrl}
            alt={item.name}
            icon={icon}
            tone="primary"
            className="aspect-4/3 w-full rounded-lg"
            sizes="(min-width: 1024px) 50vw, 100vw"
          />

          <div className="min-w-0">
            <h1 className="text-headline-large text-on-surface">{item.name}</h1>

            {item.summary ? (
              <p className="mt-3 text-body-large text-on-surface-variant">{item.summary}</p>
            ) : null}

            <p className="mt-6 text-display-small text-primary">
              {gratuito ? t('free') : formatMoney(item.priceCents, { currency: item.currency })}
            </p>

            <div className="mt-4">
              <AvailabilityBadge availability={item.availability} variant="full" />
            </div>

            {(item.startsAt || item.location) && (
              <dl className="mt-6 flex flex-col gap-3 border-t border-outline-variant pt-6">
                {item.startsAt ? (
                  <div className="flex items-start gap-3">
                    <CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="text-label-medium text-on-surface-variant">{t('when')}</dt>
                      <dd className="text-body-medium text-on-surface">
                        <EventDates startsAt={item.startsAt} endsAt={item.endsAt} />
                      </dd>
                    </div>
                  </div>
                ) : null}

                {item.location ? (
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="text-label-medium text-on-surface-variant">{t('where')}</dt>
                      <dd className="text-body-medium text-on-surface">{item.location}</dd>
                    </div>
                  </div>
                ) : null}
              </dl>
            )}

            {parteArtista ? (
              <p className="mt-6 rounded-sm bg-tertiary-container px-4 py-3 text-body-medium text-on-tertiary-container">
                {t('splitNote', {
                  percent: Math.round((parteArtista.basisPoints / BASIS_POINTS_TOTAL) * 100),
                  beneficiary: parteArtista.beneficiaryName,
                })}
              </p>
            ) : null}

            <div className="mt-8">
              {terminou ? (
                <p className="text-body-medium text-on-surface-variant">{t('ended')}</p>
              ) : user ? (
                <BuyForm
                  catalogItemId={item.id}
                  slug={item.slug}
                  availability={item.availability}
                  returnTo={caminho}
                  label={accao}
                  isFree={gratuito}
                />
              ) : item.availability.soldOut ? null : (
                /* Sem sessao: o botao leva a entrar e traz de volta a esta
                   pagina. Mostrar "Comprar" e so depois travar seria pior. */
                <div className="flex flex-col gap-3">
                  <LinkButton
                    href={`/entrar?redirect=${encodeURIComponent(caminho)}`}
                    variant="filled"
                    className="w-full sm:w-auto sm:min-w-56"
                  >
                    {item.source === 'PRODUCT' || item.source === 'DIGITAL'
                      ? t('loginToBuy')
                      : t('loginToRegister')}
                  </LinkButton>
                  <p className="text-body-small text-on-surface-variant">{t('loginNote')}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {item.description ? (
          <div className="mt-12 max-w-3xl border-t border-outline-variant pt-8">
            {item.description.split('\n\n').map((paragrafo, indice) => (
              <p
                // A ordem dos paragrafos de um texto nunca muda, por isso o
                // indice e uma chave estavel aqui.
                key={indice}
                className="mt-4 text-body-large text-on-surface-variant first:mt-0"
              >
                {paragrafo}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Datas do encontro.
 *
 * Fuso fixo em Africa/Maputo (que vale para todo Mocambique, Beira incluida):
 * a hora do culto e a hora LOCAL, nao a do telemovel de quem esta a ver.
 * Alguem a consultar a pagina de Lisboa tem de ler a hora da Beira.
 */
function EventDates({ startsAt, endsAt }: { startsAt: string; endsAt: string | null }) {
  const formato = new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Maputo',
  });

  const inicio = formato.format(new Date(startsAt));
  if (!endsAt) return <>{inicio}</>;

  const horas = new Intl.DateTimeFormat('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Maputo',
  });

  const mesmoDia = new Date(startsAt).toDateString() === new Date(endsAt).toDateString();

  return (
    <>
      {mesmoDia
        ? `${inicio} — ${horas.format(new Date(endsAt))}`
        : `${inicio} — ${formato.format(new Date(endsAt))}`}
    </>
  );
}
