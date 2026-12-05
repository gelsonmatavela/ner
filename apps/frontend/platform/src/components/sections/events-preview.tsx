import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EventCard } from '@/components/cards/event-card';
import { featuredEvents } from '@/config/events';
import { Link } from '@/i18n/navigation';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';

export function EventsPreview() {
  const t = useTranslations('events');
  const tCommon = useTranslations('common');

  return (
    <section className="bg-surface-container-low py-16 lg:py-24">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            eyebrow={t('eyebrow')}
            title={t('title')}
            description={t('description')}
            className="mb-0"
          />

          <Reveal delay={0.1}>
            <Link
              href="/eventos"
              className="state-layer -mx-3 inline-flex h-10 items-center gap-2 rounded-full px-3 text-label-large text-primary"
            >
              {tCommon('viewAll')}
              <ArrowRight className="size-[18px]" aria-hidden />
            </Link>
          </Reveal>
        </div>

        <Stagger className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featuredEvents.map((event) => (
            <StaggerItem key={event.key} className="min-w-0">
              <EventCard event={event} featured />
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
