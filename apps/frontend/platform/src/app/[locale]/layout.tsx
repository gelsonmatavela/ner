import type { Metadata, Viewport } from 'next';
import { Roboto_Flex } from 'next/font/google';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BackToTop } from '@/components/layout/back-to-top';
import { SiteFooter } from '@/components/layout/site-footer';
import { themeScript } from '@/components/layout/theme-toggle';
import { TopAppBar } from '@/components/layout/top-app-bar';
import { routing } from '@/i18n/routing';
import '../globals.css';

// Roboto e a tipografia do Material Design 3.
const roboto = Roboto_Flex({
  variable: '--font-roboto-flex',
  subsets: ['latin'],
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6fbf4' },
    { media: '(prefers-color-scheme: dark)', color: '#0f150f' },
  ],
};

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: 'metadata' });

  return {
    title: { default: t('title'), template: `%s | ${t('siteName')}` },
    description: t('description'),
    openGraph: {
      title: t('title'),
      description: t('description'),
      siteName: t('siteName'),
      locale,
      type: 'website',
    },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Permite render estatico das paginas deste idioma.
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'common' });

  // data-scroll-behavior: no Next 16 o scroll suave do CSS deixou de ser
  // anulado nas navegacoes; este atributo devolve essa gestao ao framework.
  return (
    <html lang={locale} data-scroll-behavior="smooth" className={`${roboto.variable} h-full`}>
      <head>
        {/* Aplica o tema guardado antes da primeira pintura. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col overflow-x-hidden">
        <NextIntlClientProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-label-large focus:text-on-primary"
          >
            {t('skipToContent')}
          </a>

          {/*
            Suspense a volta da barra: contem componentes de cliente que leem o
            caminho actual (usePathname) e, num layout partilhado por rotas
            dinamicas, o Next 16 exige esta fronteira.
          */}
          <Suspense fallback={<div className="h-16 bg-surface" />}>
            <TopAppBar />
          </Suspense>

          <main id="main-content" className="flex-1">
            {children}
          </main>

          <SiteFooter />
          <BackToTop />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
