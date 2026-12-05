import type { Metadata } from 'next';
import { BookOpen, HandHeart, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { serviceTimes } from '@/config/church';
import { initials, team } from '@/config/team';
import { MinistriesSection } from '@/components/sections/ministries-section';
import { AboutPreview } from '@/components/sections/about-preview';
import { Card } from '@/components/ui/card';
import { PageHero } from '@/components/ui/page-hero';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/sobre'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.about' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

const valueIcons = { faith: BookOpen, stewardship: HandHeart, service: Users } as const;
const valueKeys = ['faith', 'stewardship', 'service'] as const;

function ValuesSection() {
  const t = useTranslations('about.values');

  return (
    <section className="bg-surface py-16 lg:py-24">
      <div className="container-page">
        <SectionHeading title={t('title')} description={t('description')} align="center" />

        <Stagger className="mt-12 grid gap-4 lg:grid-cols-3">
          {valueKeys.map((key) => {
            const Icon = valueIcons[key];
            return (
              <StaggerItem key={key} className="min-w-0">
                <Card variant="filled" className="flex h-full flex-col p-6">
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-title-large text-on-surface">
                    {t(`items.${key}.title` as 'items.faith.title')}
                  </h3>
                  <p className="mt-2 text-body-medium text-on-surface-variant">
                    {t(`items.${key}.description` as 'items.faith.description')}
                  </p>
                </Card>
              </StaggerItem>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}

function ScheduleSection() {
  const t = useTranslations('about.schedule');

  return (
    <section id="horarios" className="scroll-mt-20 bg-surface-container-low py-16 lg:py-24">
      <div className="container-page">
        <SectionHeading title={t('title')} description={t('description')} />

        <Stagger as="ul" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {serviceTimes.map((service) => (
            <StaggerItem key={service.key} as="li">
              <Card variant="outlined" className="h-full p-5">
                <p className="text-label-large text-tertiary">
                  {t(`days.${service.dayKey}` as 'days.sunday')}
                </p>
                <p className="mt-2 text-display-small text-primary">{service.time}</p>
                <h3 className="mt-2 text-title-medium text-on-surface">
                  {t(`items.${service.key}` as 'items.sundayMain')}
                </h3>
                <p className="mt-1 text-body-small text-on-surface-variant">
                  {t('duration')}: {service.duration}
                </p>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

function TeamSection() {
  const t = useTranslations('about.team');

  return (
    <section className="bg-surface py-16 lg:py-24">
      <div className="container-page">
        <SectionHeading title={t('title')} description={t('description')} align="center" />

        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((member) => (
            <StaggerItem key={member.key} className="min-w-0">
              <Card
                variant="outlined"
                className="flex h-full flex-col items-center p-6 text-center"
              >
                {/* Sem fotografia: iniciais num container do M3. */}
                <span
                  className="inline-flex size-16 items-center justify-center rounded-full bg-secondary-container text-headline-small text-on-secondary-container"
                  aria-hidden
                >
                  {initials(member.name)}
                </span>
                <h3 className="mt-4 text-title-medium text-on-surface">{member.name}</h3>
                <p className="mt-1 text-body-medium text-on-surface-variant">
                  {t(`roles.${member.key}` as 'roles.pastorSamuel')}
                </p>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

export default async function AboutPage({ params }: PageProps<'/[locale]/sobre'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'about' });
  const tNav = await getTranslations({ locale, namespace: 'navigation' });
  const tImages = await getTranslations({ locale, namespace: 'images' });

  return (
    <>
      <PageHero
        eyebrow={tNav('about')}
        title={t('title')}
        description={t('description')}
        image="/images/louvor-crianca.jpg"
        imageAlt={tImages('aboutPage')}
      />
      <AboutPreview showHeading={false} showAction={false} />
      <ValuesSection />
      <ScheduleSection />
      <MinistriesSection />
      <TeamSection />
    </>
  );
}
