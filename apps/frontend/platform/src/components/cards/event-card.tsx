import { formatMoney } from '@igreja/shared';
import { ArrowRight, CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { eventCategoryStyles, type EventItem } from '@/config/events';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { cn } from '@/lib/utils';

interface EventCardProps {
  event: EventItem;
  featured?: boolean;
}

export function EventCard({ event, featured = false }: EventCardProps) {
  const t = useTranslations('events');
  const tCommon = useTranslations('common');
  const format = useFormatter();
  const startsAt = new Date(event.startsAt);

  return (
    <Card
      variant={featured ? 'elevated' : 'outlined'}
      className="flex h-full flex-col overflow-hidden"
    >
      {/* Cabecalho do cartao: bloco de container com a data em display-small. */}
      <div
        className={cn(
          'flex items-center justify-between px-5 py-4',
          featured
            ? 'bg-primary-container text-on-primary-container'
            : 'bg-surface-container text-on-surface-variant',
        )}
      >
        <div className="flex items-baseline gap-2">
          <span className="text-display-small">
            {format.dateTime(startsAt, { day: '2-digit' })}
          </span>
          <span className="text-label-large uppercase">
            {format.dateTime(startsAt, { month: 'short', year: 'numeric' })}
          </span>
        </div>

        <span className="text-label-large">
          {format.dateTime(startsAt, { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <Chip
          label={t(`categories.${event.category}` as 'categories.worship')}
          selected
          className={eventCategoryStyles[event.category]}
        />

        <h3 className="mt-4 text-title-large text-on-surface">
          {t(`items.${event.key}.title` as 'items.christmasNight.title')}
        </h3>
        <p className="mt-2 flex-1 text-body-medium text-on-surface-variant">
          {t(`items.${event.key}.description` as 'items.christmasNight.description')}
        </p>

        <dl className="mt-4 flex flex-col gap-2 text-body-medium text-on-surface-variant">
          <div className="flex items-center gap-3">
            <dt className="sr-only">{t('where')}</dt>
            <MapPin className="size-[18px] shrink-0 text-primary" aria-hidden />
            <dd>{t(`locations.${event.locationKey}` as 'locations.mainTemple')}</dd>
          </div>
          <div className="flex items-center gap-3">
            <dt className="sr-only">{t('price')}</dt>
            {event.priceCents === 0 ? (
              <CalendarDays className="size-[18px] shrink-0 text-primary" aria-hidden />
            ) : (
              <Ticket className="size-[18px] shrink-0 text-primary" aria-hidden />
            )}
            <dd className="text-on-surface">
              {event.priceCents === 0 ? tCommon('free') : formatMoney(event.priceCents)}
            </dd>
          </div>
        </dl>

        <Link
          href={`/eventos/${event.slug}`}
          className="state-layer -mx-3 mt-5 inline-flex h-10 w-fit items-center gap-2 rounded-full px-3 text-label-large text-primary"
        >
          {tCommon('details')}
          <ArrowRight className="size-[18px]" aria-hidden />
        </Link>
      </div>
    </Card>
  );
}
