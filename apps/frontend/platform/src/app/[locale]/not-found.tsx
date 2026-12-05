import { useTranslations } from 'next-intl';
import { LinkButton } from '@/components/ui/button';

export default function NotFoundPage() {
  const t = useTranslations('notFound');

  return (
    <section className="flex min-h-[60vh] items-center bg-surface-container-low py-16">
      <div className="container-page text-center">
        <p className="text-display-large text-primary-container">404</p>
        <h1 className="mt-4 text-headline-large text-on-surface">{t('title')}</h1>
        <p className="mx-auto mt-3 max-w-md text-body-large text-on-surface-variant">
          {t('description')}
        </p>
        <LinkButton href="/" variant="filled" className="mt-8">
          {t('action')}
        </LinkButton>
      </div>
    </section>
  );
}
