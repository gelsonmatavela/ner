import { formatMoney } from '@igreja/shared';
import type { Metadata } from 'next';
import { ArrowLeft, CalendarDays, MapPin, Ticket, Users } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { events, eventCategoryStyles, findEventBySlug } from '@/config/events';
import { Link } from '@/i18n/navigation';
import { LinkButton } from '@/components/ui/button';
import { assertLocale } from '@/i18n/resolve-locale';
import { routing } from '@/i18n/routing';
import { cn } from '@/lib/utils';

/** Um caminho por evento e por idioma -- tudo pre-renderizado no build. */
export function generateStaticParams() {
  return routing.locales.flatMap((locale) => events.map((event) => ({ locale, slug: event.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/eventos/[slug]'>): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = assertLocale(rawLocale);
  const event = findEventBySlug(slug);
  if (!event) return {};

  const t = await getTranslations({ locale, namespace: 'events' });
  return {
    title: t(`items.${event.key}.title` as 'items.christmasNight.title'),
    description: t(`items.${event.key}.description` as 'items.christmasNight.description'),
  };
}

export default async function EventPage({ params }: PageProps<'/[locale]/eventos/[slug]'>) {
  const { locale: rawLocale, slug } = await params;
  const locale = assertLocale(rawLocale);
  setRequestLocale(locale);

  const event = findEventBySlug(slug);
  if (!event) notFound();

  const t = await getTranslations({ locale, namespace: 'events' });
  const tCommon = await getTranslations({ locale, namespace: 'common' });
  const format = await getFormatter({ locale });

  const startsAt = new Date(event.startsAt);
  const endsAt = new Date(event.endsAt);
  const isFree = event.priceCents === 0;

  return (
    <>
      <section className="bg-primary-container py-16 text-on-primary-container lg:py-20">
        <div className="container-page">
          <Link
            href="/eventos"
            className="state-layer -mx-3 inline-flex h-10 items-center gap-2 rounded-full px-3 text-label-large"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t('backToEvents')}
          </Link>

          <div className="mt-7 max-w-3xl">
            <span
              className={cn(
                'inline-flex h-8 items-center rounded-sm px-3 text-label-large',
                eventCategoryStyles[event.category],
              )}
            >
              {t(`categories.${event.category}` as 'categories.worship')}
            </span>

            <h1 className="mt-4 text-display-small lg:text-display-medium">
              {t(`items.${event.key}.title` as 'items.christmasNight.title')}
            </h1>
            <p className="mt-4 text-body-large opacity-90">
              {t(`items.${event.key}.description` as 'items.christmasNight.description')}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-surface py-16 lg:py-20">
        <div className="container-page">
          <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
            <div className="min-w-0">
              <p className="text-body-large text-on-surface-variant">
                {t(`items.${event.key}.longDescription` as 'items.christmasNight.longDescription')}
              </p>

              <p className="mt-8 inline-flex h-8 items-center rounded-sm bg-surface-container-highest px-3 text-label-large text-on-surface-variant">
                {tCommon('demoContent')}
              </p>
            </div>

            <aside className="min-w-0">
              <div className="rounded-md bg-surface-container-low p-6">
                <dl className="flex flex-col gap-6">
                  <div className="flex items-start gap-3.5">
                    <CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="text-label-large text-on-surface-variant">{t('when')}</dt>
                      <dd className="mt-1 text-body-large text-on-surface">
                        {format.dateTime(startsAt, { dateStyle: 'full' })}
                        <br />
                        {format.dateTime(startsAt, { hour: '2-digit', minute: '2-digit' })}
                        {' - '}
                        {format.dateTime(endsAt, { hour: '2-digit', minute: '2-digit' })}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="text-label-large text-on-surface-variant">{t('where')}</dt>
                      <dd className="mt-1 text-body-large text-on-surface">
                        {t(`locations.${event.locationKey}` as 'locations.mainTemple')}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <Ticket className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="text-label-large text-on-surface-variant">{t('price')}</dt>
                      <dd className="mt-1 text-title-medium text-primary">
                        {isFree ? tCommon('free') : formatMoney(event.priceCents)}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <Users className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <dt className="text-label-large text-on-surface-variant">{t('capacity')}</dt>
                      <dd className="mt-1 text-body-large text-on-surface">
                        {t('capacityValue', { count: event.capacity })}
                      </dd>
                    </div>
                  </div>
                </dl>

                <LinkButton href="/contactos" variant="filled" className="mt-8 w-full">
                  {isFree ? t('attend') : t('ticket')}
                </LinkButton>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
