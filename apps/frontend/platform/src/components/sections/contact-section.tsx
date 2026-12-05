import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { church } from '@/config/church';
import { Card } from '@/components/ui/card';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';
import { cn } from '@/lib/utils';

interface ContactSectionProps {
  /** Em /contactos o titulo ja esta no cabecalho da pagina. */
  showHeading?: boolean;
}

export function ContactSection({ showHeading = true }: ContactSectionProps) {
  const t = useTranslations('contact');

  return (
    <section id="contactos" className="scroll-mt-20 bg-surface-container-low py-16 lg:py-24">
      <div className="container-page">
        {showHeading ? (
          <SectionHeading
            eyebrow={t('eyebrow')}
            title={t('title')}
            description={t('description')}
            align="center"
          />
        ) : null}

        <Stagger className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-4', showHeading && 'mt-12')}>
          <StaggerItem className="min-w-0">
            <Card variant="outlined" className="flex h-full flex-col p-5">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <MapPin className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-title-medium text-on-surface">{t('addressTitle')}</h3>
              <address className="mt-1.5 flex-1 text-body-medium not-italic text-on-surface-variant">
                {church.address.street}
                <br />
                {church.address.neighbourhood}
                <br />
                {church.address.city}, {church.address.country}
              </address>
              <a
                href={church.address.mapsUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="state-layer -mx-3 mt-4 inline-flex h-10 w-fit items-center rounded-full px-3 text-label-large text-primary"
              >
                {t('directions')}
              </a>
            </Card>
          </StaggerItem>

          <StaggerItem className="min-w-0">
            <Card variant="outlined" className="flex h-full flex-col p-5">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Phone className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-title-medium text-on-surface">{t('phonesTitle')}</h3>
              <ul className="mt-1.5 flex flex-1 flex-col gap-1 text-body-medium text-on-surface-variant">
                {church.phones.map((phone) => (
                  <li key={phone.href}>
                    <a href={phone.href}>{phone.label}</a>
                  </li>
                ))}
              </ul>
            </Card>
          </StaggerItem>

          <StaggerItem className="min-w-0">
            <Card variant="outlined" className="flex h-full flex-col p-5">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                <Mail className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-title-medium text-on-surface">{t('emailsTitle')}</h3>
              <ul className="mt-1.5 flex flex-1 flex-col gap-1 break-words text-body-medium text-on-surface-variant">
                {church.emails.map((email) => (
                  <li key={email.href}>
                    <a href={email.href}>{email.label}</a>
                  </li>
                ))}
              </ul>
            </Card>
          </StaggerItem>

          <StaggerItem className="min-w-0">
            <div className="flex h-full flex-col rounded-md bg-secondary-container p-5 text-on-secondary-container">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-secondary text-on-secondary">
                <Clock className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-title-medium">{t('visitTitle')}</h3>
              <p className="mt-1.5 flex-1 text-body-medium opacity-90">{t('visitDescription')}</p>
              <p className="mt-4 text-label-large">{t('hoursValue')}</p>
            </div>
          </StaggerItem>
        </Stagger>
      </div>
    </section>
  );
}
