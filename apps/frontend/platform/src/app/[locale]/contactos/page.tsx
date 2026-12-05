import type { Metadata } from 'next';
import { MapPin } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { church, serviceTimes } from '@/config/church';
import { ContactSection } from '@/components/sections/contact-section';
import { PageHero } from '@/components/ui/page-hero';
import { MediaPlaceholder } from '@/components/ui/media-placeholder';
import { Reveal } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';
import { assertLocale } from '@/i18n/resolve-locale';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/contactos'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'pages.contact' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function ContactPage({ params }: PageProps<'/[locale]/contactos'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: 'contact' });
  const tImages = await getTranslations({ locale, namespace: 'images' });
  const tSchedule = await getTranslations({ locale, namespace: 'about.schedule' });

  return (
    <>
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
        image="/images/templo-interior.jpg"
        imageAlt={tImages('contact')}
      />

      <ContactSection showHeading={false} />

      <section className="bg-surface py-16 lg:py-24">
        <div className="container-page">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="min-w-0">
              <SectionHeading title={tSchedule('title')} description={tSchedule('description')} />

              <ul className="mt-8 flex flex-col divide-y divide-outline-variant border-y border-outline-variant">
                {serviceTimes.map((service) => (
                  <li key={service.key} className="flex items-center justify-between gap-4 py-4">
                    <div>
                      <p className="text-title-medium text-on-surface">
                        {tSchedule(`items.${service.key}` as 'items.sundayMain')}
                      </p>
                      <p className="mt-0.5 text-body-medium text-on-surface-variant">
                        {tSchedule(`days.${service.dayKey}` as 'days.sunday')}
                      </p>
                    </div>
                    <span className="text-title-large text-primary">{service.time}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Reveal variant="fade" className="min-w-0">
              {/* Sem mapa incorporado: evita carregar scripts de terceiros no
                  site. O bloco abre o Google Maps numa janela nova. */}
              <a
                href={church.address.mapsUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="group block overflow-hidden rounded-lg"
              >
                <MediaPlaceholder
                  alt={t('directions')}
                  icon={MapPin}
                  className="aspect-4/3 w-full"
                />
                <span className="mt-4 inline-flex items-center gap-2 text-label-large text-primary">
                  {t('directions')}
                </span>
              </a>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
