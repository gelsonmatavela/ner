import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HeartHandshake, Lock, MessageCircleHeart } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CrisisNotice } from '@/components/therapy/crisis-notice';
import { TherapistGrid, TherapistGridSkeleton } from '@/components/therapy/therapist-grid';
import { Card } from '@/components/ui/card';
import { PageHero } from '@/components/ui/page-hero';
import { SectionHeading } from '@/components/ui/section-heading';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/terapia'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.therapy' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

const PASSOS = ['first', 'second', 'third'] as const;

/**
 * A seccao de terapia, do lado de quem procura ajuda.
 *
 * E PUBLICA de proposito, ate a lista de quem atende. Obrigar a criar conta so
 * para espreitar quem sao os psicologos afastaria exactamente quem mais
 * hesita. A conta so e precisa para marcar -- e ai faz sentido, porque um
 * atendimento tem de poder ser retomado.
 */
export default async function TherapyPage({ params }: PageProps<'/[locale]/terapia'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'therapy' });
  const tImages = await getTranslations({ locale, namespace: 'images' });

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/correntes-quebradas.jpg"
        imageAlt={tImages('giving')}
      />

      {/* O aviso vem antes da lista. Quem chega em crise nao le a pagina toda:
          le o que aparece primeiro. */}
      <section className="bg-surface-container-low py-10">
        <div className="container-page">
          <div className="mx-auto w-full max-w-3xl">
            <CrisisNotice />
          </div>
        </div>
      </section>

      <section className="bg-surface py-12 lg:py-16">
        <div className="container-page">
          <SectionHeading title={t('whoTitle')} description={t('whoDescription')} />

          <div className="mt-10">
            <Suspense fallback={<TherapistGridSkeleton />}>
              <TherapistGrid />
            </Suspense>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-low py-16 lg:py-24">
        <div className="container-page">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            <div className="min-w-0">
              <SectionHeading title={t('howTitle')} description={t('howDescription')} />

              <ol className="mt-8 flex flex-col gap-5">
                {PASSOS.map((passo, indice) => (
                  <li key={passo} className="flex items-start gap-4">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-label-large text-on-primary">
                      {indice + 1}
                    </span>
                    <p className="pt-1 text-body-medium text-on-surface-variant">
                      {t(`steps.${passo}` as 'steps.first')}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <Promessa
                icon={Lock}
                title={t('promises.privacy.title')}
                body={t('promises.privacy.body')}
              />
              <Promessa
                icon={HeartHandshake}
                title={t('promises.free.title')}
                body={t('promises.free.body')}
              />
              <Promessa
                icon={MessageCircleHeart}
                title={t('promises.urgent.title')}
                body={t('promises.urgent.body')}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Promessa({
  icon: Icone,
  title,
  body,
}: {
  icon: typeof Lock;
  title: string;
  body: string;
}) {
  return (
    <Card variant="filled" className="h-full p-5">
      <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
        <Icone className="size-5" aria-hidden />
      </span>
      <h3 className="mt-4 text-title-small text-on-surface">{title}</h3>
      <p className="mt-1 text-body-small text-on-surface-variant">{body}</p>
    </Card>
  );
}
