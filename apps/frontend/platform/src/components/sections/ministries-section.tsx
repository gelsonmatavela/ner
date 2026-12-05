import { CalendarCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ministries, ministryToneStyles, ministryWatermarkStyles } from '@/config/ministries';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';
import { cn } from '@/lib/utils';

export function MinistriesSection() {
  const t = useTranslations('ministries');

  return (
    <section className="bg-surface py-16 lg:py-24">
      <div className="container-page">
        <SectionHeading
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
          align="center"
        />

        <Stagger as="ul" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.05}>
          {ministries.map((ministry) => {
            const Icon = ministry.icon;
            return (
              <StaggerItem key={ministry.key} as="li" variant="scaleIn">
                <div
                  className={cn(
                    'group relative flex h-full min-h-44 flex-col justify-end overflow-hidden rounded-md p-5',
                    ministryToneStyles[ministry.tone],
                  )}
                >
                  <Icon
                    className={cn(
                      'pointer-events-none absolute -right-4 -top-4 size-28 transition-transform duration-500 group-hover:scale-110',
                      ministryWatermarkStyles[ministry.tone],
                    )}
                    strokeWidth={1.25}
                    aria-hidden
                  />
                  <h3 className="relative text-title-large">
                    {t(`items.${ministry.key}.title` as 'items.worship.title')}
                  </h3>
                  <p className="relative mt-1 text-body-medium opacity-80">
                    {t(`items.${ministry.key}.description` as 'items.worship.description')}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>

        <Reveal delay={0.1}>
          <p className="mt-10 flex items-center justify-center gap-2 text-center text-body-medium text-on-surface-variant">
            <CalendarCheck className="size-[18px] shrink-0 text-primary" aria-hidden />
            {t('note')}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
