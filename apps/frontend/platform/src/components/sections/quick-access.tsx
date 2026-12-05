import type { Route } from 'next';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { quickAccessItems } from '@/config/quick-access';
import { Link } from '@/i18n/navigation';
import { Card } from '@/components/ui/card';

/** Quatro atalhos em cartoes do M3, logo abaixo do hero. */
export function QuickAccess() {
  const t = useTranslations('quickAccess');

  return (
    <section className="bg-surface py-12 lg:py-16">
      <div className="container-page">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickAccessItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link href={item.href as Route} className="block h-full">
                  <Card variant="filled" interactive className="group flex h-full flex-col p-5">
                    <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary text-on-primary">
                      <Icon className="size-5" aria-hidden />
                    </span>

                    <h3 className="mt-4 inline-flex items-center gap-1.5 text-title-medium text-on-surface">
                      {t(`items.${item.key}.title` as 'items.services.title')}
                      <ArrowRight
                        className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </h3>
                    <p className="mt-1.5 text-body-medium text-on-surface-variant">
                      {t(`items.${item.key}.description` as 'items.services.description')}
                    </p>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
