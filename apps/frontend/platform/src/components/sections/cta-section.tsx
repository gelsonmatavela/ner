import { useTranslations } from 'next-intl';
import { church, primaryPhone } from '@/config/church';
import { LinkButton } from '@/components/ui/button';
import { Reveal } from '@/components/ui/motion';

/**
 * Chamada a accao num bloco tertiary-container: a cor de destaque do esquema,
 * sem sair da paleta gerada.
 */
export function CallToActionSection() {
  const t = useTranslations('callToAction');

  return (
    <section className="bg-surface py-12 lg:py-16">
      <div className="container-page">
        <Reveal>
          <div className="flex flex-col items-start gap-8 rounded-xl bg-tertiary-container p-8 text-on-tertiary-container lg:flex-row lg:items-center lg:justify-between lg:p-12">
            <div className="max-w-xl">
              <h2 className="text-headline-medium lg:text-headline-large">{t('title')}</h2>
              <p className="mt-3 text-body-large opacity-90">{t('description')}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <LinkButton href={church.address.mapsUrl} external variant="filled">
                {t('primary')}
              </LinkButton>
              <LinkButton href={primaryPhone.href} external variant="outlinedCurrent">
                {t('secondary')}
              </LinkButton>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
