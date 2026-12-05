import { useTranslations } from 'next-intl';
import { ProjectCard } from '@/components/cards/project-card';
import { projects, transparencySummary } from '@/config/projects';
import { Card } from '@/components/ui/card';
import { LinearProgress } from '@/components/ui/linear-progress';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';

export function ProjectsSection() {
  const t = useTranslations('projects');

  return (
    <section className="bg-surface-container-low py-16 lg:py-24">
      <div className="container-page">
        <SectionHeading
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
          align="center"
        />

        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {projects.map((project) => (
            <StaggerItem key={project.key} className="min-w-0">
              <ProjectCard project={project} />
            </StaggerItem>
          ))}
        </Stagger>

        <Reveal delay={0.1} className="mt-12">
          <Card variant="outlined" className="p-6 lg:p-8">
            <h3 className="text-headline-small text-on-surface">{t('transparency.title')}</h3>
            <p className="mt-2 max-w-2xl text-body-medium text-on-surface-variant">
              {t('transparency.description')}
            </p>

            <dl className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {transparencySummary.map((entry) => {
                const label = t(
                  `transparency.items.${entry.key}` as 'transparency.items.ministries',
                );
                return (
                  <div key={entry.key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <dt className="text-body-medium text-on-surface-variant">{label}</dt>
                      <dd className="text-title-large text-primary">{entry.percent}%</dd>
                    </div>
                    <LinearProgress value={entry.percent} label={label} className="mt-2" />
                  </div>
                );
              })}
            </dl>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}
