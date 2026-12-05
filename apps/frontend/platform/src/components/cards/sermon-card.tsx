import { Clock } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { sermonMediaIcons, type Sermon } from '@/config/sermons';
import { Card } from '@/components/ui/card';

const mediaActionKey = {
  video: 'watch',
  audio: 'listen',
  text: 'read',
} as const;

export function SermonCard({ sermon }: { sermon: Sermon }) {
  const t = useTranslations('sermons');
  const format = useFormatter();
  const MediaIcon = sermonMediaIcons[sermon.media];
  const action = t(mediaActionKey[sermon.media]);

  return (
    <Card variant="filled" className="flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary text-on-primary">
          <MediaIcon className="size-5" aria-hidden />
        </span>
        <span className="text-label-large text-tertiary">
          {t(`series.${sermon.seriesKey}` as 'series.stewardship')}
        </span>
      </div>

      <h3 className="mt-4 text-title-large text-on-surface">
        {t(`items.${sermon.key}.title` as 'items.faithfulInLittle.title')}
      </h3>
      <p className="mt-2 flex-1 text-body-medium text-on-surface-variant">
        {t(`items.${sermon.key}.description` as 'items.faithfulInLittle.description')}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-body-small text-on-surface-variant">
        <span className="text-on-surface">
          {t(`speakers.${sermon.speakerKey}` as 'speakers.pastorSamuel')}
        </span>
        <span>{format.dateTime(new Date(sermon.publishedAt), { dateStyle: 'medium' })}</span>
        {sermon.durationMinutes > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden />
            {t('minutes', { count: sermon.durationMinutes })}
          </span>
        ) : null}
      </div>

      {/* Sem ficheiro publicado ainda: o cartao diz a verdade em vez de abrir um link morto. */}
      <p className="mt-5 inline-flex w-fit rounded-sm bg-surface-container px-3 py-1.5 text-label-large text-on-surface-variant">
        {sermon.href ? action : t('notAvailable')}
      </p>
    </Card>
  );
}
