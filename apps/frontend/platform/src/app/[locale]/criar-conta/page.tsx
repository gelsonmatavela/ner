import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AuthForm } from '@/components/forms/auth-form';
import { Link } from '@/i18n/navigation';
import { assertLocale } from '@/i18n/resolve-locale';
import { getCurrentUser } from '@/lib/session';
import { safeRedirectTarget } from '@/lib/redirect';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/criar-conta'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'auth.register' });
  return { title: t('title'), description: t('description') };
}

/**
 * A casca e estatica; a leitura da sessao vive dentro do `<Suspense>`.
 *
 * O `cacheComponents` do Next 16 nao deixa ler cookies durante o build, e e
 * exactamente isso que `getCurrentUser()` faz.
 */
export default async function RegisterPage({
  params,
  searchParams,
}: PageProps<'/[locale]/criar-conta'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <Suspense fallback={<FormSkeleton />}>
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}

function FormSkeleton() {
  return (
    <section className="bg-surface-container-low py-16 lg:py-24" aria-hidden>
      <div className="container-page">
        <div className="mx-auto w-full max-w-md">
          <div className="h-9 w-56 animate-pulse rounded-sm bg-surface-container-highest" />
          <div className="mt-8 h-96 animate-pulse rounded-lg bg-surface-container" />
        </div>
      </div>
    </section>
  );
}

async function RegisterContent({
  searchParams,
}: {
  searchParams: PageProps<'/[locale]/criar-conta'>['searchParams'];
}) {
  const destino = safeRedirectTarget((await searchParams).redirect);

  // Ja autenticado: segue directo para onde ia. Mostrar o formulario a quem ja
  // entrou so faz a pessoa duvidar se a sessao caiu.
  if (await getCurrentUser()) redirect(destino);

  const t = await getTranslations('auth');

  return (
    <section className="bg-surface-container-low py-16 lg:py-24">
      <div className="container-page">
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-headline-medium text-on-surface">{t('register.title')}</h1>
          <p className="mt-2 text-body-medium text-on-surface-variant">
            {t('register.description')}
          </p>

          <div className="mt-8 rounded-lg bg-surface p-6 shadow-level1 sm:p-8">
            <AuthForm
              mode="register"
              redirectTo={destino}
              labels={{
                name: t('fields.name'),
                email: t('fields.email'),
                phone: t('fields.phone'),
                phoneHint: t('fields.phoneHint'),
                password: t('fields.password'),
                passwordHint: t('fields.passwordHint'),
                submit: t('register.submit'),
                pending: t('register.pending'),
              }}
            />
          </div>

          <p className="mt-6 text-center text-body-medium text-on-surface-variant">
            {t('register.hasAccount')}{' '}
            <Link
              href={{ pathname: '/entrar', query: { redirect: destino } }}
              className="text-primary underline-offset-4 hover:underline"
            >
              {t('register.login')}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
