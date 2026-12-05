import { formatMoney } from '@igreja/shared';
import { CalendarDays, GraduationCap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { courseLevelStyles, type Course } from '@/config/courses';
import { LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Divider } from '@/components/ui/list-item';

export function CourseCard({ course }: { course: Course }) {
  const t = useTranslations('courses');

  return (
    <Card variant="outlined" className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-4">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
          <GraduationCap className="size-5" aria-hidden />
        </span>
        <Chip
          label={t(`levels.${course.level}` as 'levels.intro')}
          selected
          className={courseLevelStyles[course.level]}
        />
      </div>

      <h3 className="mt-4 text-title-large text-on-surface">
        {t(`items.${course.key}.title` as 'items.newBelievers.title')}
      </h3>
      <p className="mt-2 flex-1 text-body-medium text-on-surface-variant">
        {t(`items.${course.key}.description` as 'items.newBelievers.description')}
      </p>

      <dl className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-small text-on-surface-variant">
        <dt className="sr-only">{t('lessons', { count: course.lessons })}</dt>
        <dd>{t('lessons', { count: course.lessons })}</dd>
        <span aria-hidden>&middot;</span>
        <dd>{t('weeks', { count: course.weeks })}</dd>
        <span aria-hidden>&middot;</span>
        <dd className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4" aria-hidden />
          {t(`schedules.${course.scheduleKey}` as 'schedules.sundayAfternoon')}
        </dd>
      </dl>

      <Divider className="mt-5" />

      <div className="mt-4 flex items-center justify-between gap-4">
        <span className="text-title-medium text-on-surface">
          {course.priceCents === 0 ? t('free') : formatMoney(course.priceCents)}
        </span>
        <LinkButton href="/contactos" variant="outlined">
          {t('enroll')}
        </LinkButton>
      </div>
    </Card>
  );
}
