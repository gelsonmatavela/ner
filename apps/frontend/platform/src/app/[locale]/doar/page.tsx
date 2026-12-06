import { formatMoney } from '@igreja/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Info, Receipt } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { givingPurposes, paymentMethods } from '@/config/giving';
import { projects } from '@/config/projects';
import { ProjectCard } from '@/components/cards/project-card';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { PageHero } from '@/components/ui/page-hero';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';
import { assertLocale } from '@/i18n/resolve-locale';
import { DonateForm } from '@/components/forms/donate-form';
import { getCurrentUser } from '@/lib/session';

export async function generateMetadata({ params }: PageProps<'/[locale]/doar'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.giving' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

const stepKeys = ['first', 'second', 'third'] as const;

/**
 * O formulario, com o nome ja preenchido a quem tem sessao.
 *
 * Separado da pagina porque ler o cookie da sessao e dado do pedido: sem esta
 * fronteira, o resto -- as finalidades, os passos, os numeros das carteiras --
 * deixava de poder ser gerado no build so por causa de um campo preenchido.
 */
async function DonateFormLoader() {
  const user = await getCurrentUser();
  return <DonateForm userName={user?.name ?? null} returnTo="/doar" />;
}

export default async function GivingPage({ params }: PageProps<'/[locale]/doar'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'giving' });
  const tDonate = await getTranslations({ locale, namespace: 'donate' });
  const tImages = await getTranslations({ locale, namespace: 'images' });
  const tProjects = await getTranslations({ locale, namespace: 'projects' });

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/correntes-quebradas.jpg"
        imageAlt={tImages('giving')}
      />{' '}
      {/* O formulario vem primeiro: quem entrou nesta pagina ja decidiu dar.
          Obriga-lo a ler tres seccoes antes de encontrar o campo do valor e
          perder quem veio com pressa. */}
      <section className="bg-surface-container-low py-12 lg:py-16">
        <div className="container-page">
          <div className="mx-auto w-full max-w-2xl">
            <h2 className="text-headline-medium text-on-surface">{tDonate('formTitle')}</h2>
            <div className="mt-8 rounded-lg bg-surface p-6 shadow-level1 sm:p-8">
              <Suspense
                fallback={
                  <div className="h-[42rem] animate-pulse rounded-md bg-surface-container" />
                }
              >
                <DonateFormLoader />
              </Suspense>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-surface py-16 lg:py-24">
        <div className="container-page">
          <Stagger className="grid gap-4 lg:grid-cols-3">
            {givingPurposes.map((purpose) => {
              const Icon = purpose.icon;
              return (
                <StaggerItem key={purpose.key} className="min-w-0">
                  <Card variant="outlined" className="flex h-full flex-col p-6">
                    <span className="inline-flex size-10 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h2 className="mt-4 text-title-large text-on-surface">
                      {t(`purposes.${purpose.key}.title` as 'purposes.tithe.title')}
                    </h2>
                    <p className="mt-2 flex-1 text-body-medium text-on-surface-variant">
                      {t(`purposes.${purpose.key}.description` as 'purposes.tithe.description')}
                    </p>

                    {purpose.suggestedCents.length > 0 ? (
                      <div className="mt-5">
                        <p className="text-label-large text-on-surface-variant">
                          {t('chooseAmount')}
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {purpose.suggestedCents.map((amount) => (
                            <li key={amount}>
                              <Chip label={formatMoney(amount)} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </Card>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>
      <section className="bg-surface-container-low py-16 lg:py-24">
        <div className="container-page">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
            <div className="min-w-0">
              <SectionHeading title={t('howTo')} description={t('steps.title')} />

              <ol className="mt-8 flex flex-col gap-5">
                {stepKeys.map((step, index) => (
                  <li key={step} className="flex items-start gap-4">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-label-large text-on-primary">
                      {index + 1}
                    </span>
                    <p className="pt-1 text-body-medium text-on-surface-variant">
                      {t(`steps.${step}` as 'steps.first')}
                    </p>
                  </li>
                ))}
              </ol>

              <p className="mt-8 flex items-start gap-3 rounded-md bg-surface-container p-4 text-body-medium text-on-surface-variant">
                <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                {t('note')}
              </p>

              <p className="mt-4 flex items-start gap-3 rounded-md bg-surface-container p-4 text-body-medium text-on-surface-variant">
                <Receipt className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                {t('receiptNote')}
              </p>
            </div>

            <div className="min-w-0">
              <h2 className="text-headline-small text-on-surface">{t('methodsTitle')}</h2>

              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {paymentMethods.map((method) => {
                  const Icon = method.icon;
                  return (
                    <li key={method.key}>
                      <Card variant="filled" className="h-full p-5">
                        <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <h3 className="mt-4 text-title-medium text-on-surface">
                          {t(`methods.${method.labelKey}` as 'methods.mpesa')}
                        </h3>
                        <p className="mt-1 text-title-medium text-primary">{method.number}</p>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-surface py-16 lg:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow={tProjects('eyebrow')}
            title={tProjects('title')}
            description={tProjects('description')}
            align="center"
          />

          <Stagger className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {projects.map((project) => (
              <StaggerItem key={project.key} className="min-w-0">
                <ProjectCard project={project} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
    </>
  );
}
