import { Clock, MapPin, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { church, developer } from '@/config/church';
import { footerLinkGroups } from '@/config/navigation';
import { Link } from '@/i18n/navigation';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Divider } from '@/components/ui/list-item';
import { LanguageMenu } from './language-menu';

/**
 * Ano fixo de proposito: um `new Date()` num site estatico faz o servidor e o
 * browser renderizarem anos diferentes na viragem do ano -- e com o
 * cacheComponents do Next 16 isso nem sequer compila.
 */
const COPYRIGHT_YEAR = 2026;

export function SiteFooter() {
  const t = useTranslations('footer');
  const tNav = useTranslations('navigation');
  const tContact = useTranslations('contact');

  return (
    <footer className="bg-surface-container text-on-surface">
      <div className="container-page py-14 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr]">
          <div className="min-w-0">
            <BrandLogo />
            <p className="mt-5 max-w-xs text-body-medium text-on-surface-variant">{t('tagline')}</p>

            <ul className="mt-6 flex items-center gap-2">
              {church.social.map((network) => {
                const Icon = network.icon;
                return (
                  <li key={network.name}>
                    <a
                      href={network.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label={network.name}
                      className="state-layer inline-flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"
                    >
                      <Icon className="size-[18px]" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          {footerLinkGroups.map((group) => (
            <div key={group.key} className="min-w-0">
              <h2 className="text-title-small text-on-surface">
                {t(`groups.${group.key}` as 'groups.church')}
              </h2>
              <ul className="mt-4 flex flex-col gap-1">
                {group.links.map((link) => (
                  <li key={link.labelKey}>
                    <Link
                      href={link.href}
                      className="state-layer -mx-2 inline-flex h-9 items-center rounded-xs px-2 text-body-medium text-on-surface-variant"
                    >
                      {tNav(link.labelKey as 'about')}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="min-w-0">
            <h2 className="text-title-small text-on-surface">{t('contactTitle')}</h2>
            <address className="mt-4 flex flex-col gap-3 text-body-medium not-italic text-on-surface-variant">
              <a
                href={church.address.mapsUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-start gap-3"
              >
                <MapPin className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden />
                <span>
                  {church.address.street}
                  <br />
                  {church.address.neighbourhood}, {church.address.city}
                </span>
              </a>

              {church.phones.map((phone) => (
                <a key={phone.href} href={phone.href} className="flex items-center gap-3">
                  <Phone className="size-[18px] shrink-0 text-primary" aria-hidden />
                  {phone.label}
                </a>
              ))}

              <span className="flex items-center gap-3">
                <Clock className="size-[18px] shrink-0 text-primary" aria-hidden />
                {tContact('hoursValue')}
              </span>
            </address>
          </div>
        </div>
      </div>

      <Divider />

      <div
        id="footer-bottom-bar"
        className="container-page flex flex-col items-center justify-between gap-3 py-5 text-body-small text-on-surface-variant sm:flex-row"
      >
        <p>
          &copy; {COPYRIGHT_YEAR} {church.name}. {t('rights')}
        </p>

        <div className="flex items-center gap-4">
          <p>
            {t('developedBy')}{' '}
            <a
              href={developer.href}
              target="_blank"
              rel="noreferrer noopener"
              className="text-primary"
            >
              {developer.name}
            </a>
          </p>
          <LanguageMenu dropUp />
        </div>
      </div>
    </footer>
  );
}
