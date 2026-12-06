import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { Package, ShoppingBag } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatMoney } from '@igreja/shared';
import { Button, LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { logoutAction } from '@/app/actions/auth';
import { assertLocale } from '@/i18n/resolve-locale';
import { api } from '@/lib/api';
import { getCurrentUser } from '@/lib/session';
import type { Order, Paginated } from '@/lib/types';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/conta'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'auth.account' });
  // Pagina pessoal: nao vai para os motores de busca.
  return { title: t('title'), robots: { index: false, follow: false } };
}

/**
 * A casca e estatica; o miolo le a sessao dentro do `<Suspense>`.
 *
 * O `cacheComponents` do Next 16 exige esta fronteira: cookies e chamadas a
 * API sao dados do pedido e nao podem ser lidos durante o build.
 */
export default async function AccountPage({ params }: PageProps<'/[locale]/conta'>) {
  const locale = assertLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <Suspense fallback={<AccountSkeleton />}>
      <AccountContent locale={locale} />
    </Suspense>
  );
}

function AccountSkeleton() {
  return (
    <section className="bg-surface-container-low py-12 lg:py-20" aria-hidden>
      <div className="container-page">
        <div className="mx-auto w-full max-w-3xl">
          <div className="h-9 w-64 animate-pulse rounded-sm bg-surface-container-highest" />
          <div className="mt-10 flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-md border border-outline-variant bg-surface-container"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

async function AccountContent({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) redirect('/entrar?redirect=%2Fconta');

  const t = await getTranslations('auth.account');
  const tCheckout = await getTranslations('checkout');

  const encomendas = await api<Paginated<Order>>('/v1/me/orders?pageSize=50').catch(() => null);
  const lista = encomendas?.data ?? [];

  return (
    <section className="bg-surface-container-low py-12 lg:py-20">
      <div className="container-page">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-headline-medium text-on-surface">
                {t('greeting', { name: user.name })}
              </h1>
              <p className="mt-2 text-body-medium text-on-surface-variant">{t('description')}</p>
            </div>

            <form action={logoutAction}>
              <Button type="submit" variant="text">
                {t('logout')}
              </Button>
            </form>
          </div>

          {lista.length === 0 ? (
            <Card variant="outlined" className="mt-10 p-8 text-center">
              <Package className="mx-auto size-12 text-on-surface-variant" aria-hidden />
              <p className="mt-4 text-title-medium text-on-surface">{t('noOrders')}</p>
              <p className="mt-2 text-body-medium text-on-surface-variant">{t('noOrdersHint')}</p>
              <LinkButton href="/loja" variant="tonal" className="mt-6">
                <ShoppingBag className="size-4" aria-hidden />
                {t('browse')}
              </LinkButton>
            </Card>
          ) : (
            <ul className="mt-10 flex flex-col gap-3">
              {lista.map((encomenda) => (
                <li key={encomenda.id}>
                  <Card variant="outlined" className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-title-medium text-on-surface">
                          {encomenda.items.map((item) => item.description).join(' · ')}
                        </p>
                        <p className="mt-1 text-body-small text-on-surface-variant">
                          {encomenda.reference} ·{' '}
                          {new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                            timeZone: 'Africa/Maputo',
                          }).format(new Date(encomenda.createdAt))}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-title-medium text-primary">
                          {encomenda.totalCents === 0
                            ? '—'
                            : formatMoney(encomenda.totalCents, { currency: encomenda.currency })}
                        </p>
                        <StatusChip status={encomenda.status} />
                      </div>
                    </div>

                    {/* Por pagar: o caminho de volta ao pagamento tem de estar
                        aqui, senao a encomenda fica orfa no histórico. */}
                    {encomenda.status === 'PENDING' && encomenda.payment ? (
                      <LinkButton
                        href={`/pagamento/${encomenda.id}`}
                        variant="tonal"
                        className="mt-4"
                      >
                        {tCheckout('title')}
                      </LinkButton>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-8 text-body-small text-on-surface-variant">{t('anonymousNote')}</p>
        </div>
      </div>
    </section>
  );
}

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: 'bg-primary-container text-on-primary-container',
  PENDING: 'bg-tertiary-container text-on-tertiary-container',
  CANCELLED: 'bg-error-container text-on-error-container',
  REFUNDED: 'bg-surface-container-highest text-on-surface-variant',
};

const STATUS_LABELS: Record<string, string> = {
  CONFIRMED: 'Confirmado',
  PENDING: 'Por pagar',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
};

function StatusChip({ status }: { status: string }) {
  return (
    <span
      className={`mt-1 inline-block rounded-full px-3 py-0.5 text-label-small ${
        STATUS_STYLES[status] ?? STATUS_STYLES['REFUNDED']
      }`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
