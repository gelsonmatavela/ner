import { formatMoney } from '@igreja/shared';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { progressPercent, type Project } from '@/config/projects';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { LinearProgress } from '@/components/ui/linear-progress';
import { cn } from '@/lib/utils';

export function ProjectCard({ project }: { project: Project }) {
  const t = useTranslations('projects');
  const Icon = project.icon;
  const percent = progressPercent(project);
  const isComplete = project.status === 'completed';
  const title = t(`items.${project.key}.title` as 'items.communityFarm.title');

  return (
    <Card variant="filled" className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-4">
        <span
          className={cn(
            'inline-flex size-10 items-center justify-center rounded-full',
            isComplete
              ? 'bg-primary text-on-primary'
              : 'bg-primary-container text-on-primary-container',
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>

        {isComplete ? (
          <Chip label={t('completed')} icon={Check} selected />
        ) : (
          <span className="text-headline-small text-primary">{percent}%</span>
        )}
      </div>

      <h3 className="mt-4 text-title-large text-on-surface">{title}</h3>
      <p className="mt-2 flex-1 text-body-medium text-on-surface-variant">
        {t(`items.${project.key}.description` as 'items.communityFarm.description')}
      </p>

      <div className="mt-5">
        {/* Sempre em primary: no M3 o vermelho esta reservado ao papel `error`. */}
        <LinearProgress value={percent} label={title} />

        {/* Valor angariado em destaque; a meta fica como referencia discreta. */}
        <dl className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className="sr-only">{t('raised')}</dt>
          <dd className="text-title-medium text-on-surface">{formatMoney(project.raisedCents)}</dd>
          <dt className="sr-only">{t('goal')}</dt>
          <dd className="text-body-small text-on-surface-variant">
            {t('goal')}: {formatMoney(project.goalCents)}
          </dd>
        </dl>
      </div>
    </Card>
  );
}
