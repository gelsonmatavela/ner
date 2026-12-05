import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SermonCard } from '@/components/cards/sermon-card';
import { sermons } from '@/config/sermons';
import { Link } from '@/i18n/navigation';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';

export function SermonsPreview() {
  const t = useTranslations('sermons');
  const tCommon = useTranslations('common');
  const latest = sermons.slice(0, 3);

  return (
    <section className="bg-surface py-16 lg:py-24">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            eyebrow={t('eyebrow')}
            title={t('title')}
            description={t('description')}
          />

          <Reveal delay={0.1}>
            <Link
              href="/conteudo"
              className="state-layer -mx-3 inline-flex h-10 items-center gap-2 rounded-full px-3 text-label-large text-primary"
            >
              {tCommon('viewAll')}
              <ArrowRight className="size-[18px]" aria-hidden />
            </Link>
          </Reveal>
        </div>

        <Stagger className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {latest.map((sermon) => (
            <StaggerItem key={sermon.key} className="min-w-0">
              <SermonCard sermon={sermon} />
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
