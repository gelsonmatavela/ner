import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatMoney } from '@igreja/shared';
import { PaymentFlow } from '@/components/checkout/payment-flow';
import { LinkButton } from '@/components/ui/button';
import { assertLocale } from '@/i18n/resolve-locale';
import { ApiError, publicApi } from '@/lib/api';
import { CHURCH_SLUG } from '@/lib/catalog';
import { getCurrentUser } from '@/lib/session';
import type { OrderSummary } from '@/lib/types';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/pagamento/[orderId]'>): Promise<Metadata> {
  const locale = assertLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'checkout' });
  // Nao indexar: este endereco leva o id de uma encomenda concreta.
  return { title: t('title'), robots: { index: false, follow: false } };
}

/**
 * A pagina e so a fronteira; o miolo esta todo em `PaymentContent`.
 *
 * Aqui dentro nada pode ser sabido de antemao: o id da encomenda vem do
 * endereco, o valor vem da API e o telemovel vem da sessao. Com o
 * `cacheComponents` do Next 16, tudo isso tem de acontecer dentro de um
 * `<Suspense>` -- caso contrario a rota inteira deixa de poder ser preparada
 * no build e cada visita espera pela casca antes de ver seja o que for.
 */
export default function PaymentPage({ params }: PageProps<'/[locale]/pagamento/[orderId]'>) {
  return (
    <Suspense fallback={<PaymentSkeleton />}>
      <PaymentContent params={params} />
    </Suspense>
  );
}

/** A mesma caixa, vazia, enquanto a encomenda nao chega. */
function PaymentSkeleton() {
  return (
    <section className="bg-surface-container-low py-12 lg:py-20" aria-hidden>
      <div className="container-page">
        <div className="mx-auto w-full max-w-xl">
          <div className="h-9 w-56 animate-pulse rounded-sm bg-surface-container-highest" />
          <div className="mt-8 h-20 animate-pulse rounded-lg bg-surface-container" />
          <div className="mt-6 h-96 animate-pulse rounded-lg bg-surface" />
        </div>
      </div>
    </section>
  );
}

async function PaymentContent({
  params,
}: {
  params: PageProps<'/[locale]/pagamento/[orderId]'>['params'];
}) {
  const { locale, orderId } = await params;
  setRequestLocale(assertLocale(locale));

  const t = await getTranslations('checkout');
  const [order, user] = await Promise.all([loadOrder(orderId), getCurrentUser()]);

  if (!order) notFound();

  const eDoacao = order.source === 'DONATION';

  // Gratuito: a encomenda ja nasceu confirmada. Nao ha formulario nenhum a
  // mostrar -- so a confirmacao e a referencia.
  if (order.totalCents === 0 || !order.payment) {
    return (
      <Shell title={t('title')}>
        <div className="rounded-lg bg-surface p-6 text-center shadow-level1 sm:p-10">
          <CheckCircle2 className="mx-auto size-14 text-primary" aria-hidden />
          <h2 className="mt-4 text-headline-small text-on-surface">{t('free.title')}</h2>
          <p className="mt-2 text-body-large text-on-surface-variant">{t('free.description')}</p>
          <p className="mt-6 rounded-sm bg-primary-container px-4 py-3 text-body-medium text-on-primary-container">
            {t('free.reference', { reference: order.reference })}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <LinkButton href="/conta" variant="filled">
              {t('paid.myAccount')}
            </LinkButton>
            <LinkButton href="/" variant="text">
              {t('paid.home')}
            </LinkButton>
          </div>
        </div>
      </Shell>
    );
  }

  if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
    return (
      <Shell title={t('title')}>
        <p className="rounded-lg bg-surface p-6 text-body-large text-on-surface-variant shadow-level1">
          {t('expired')}
        </p>
      </Shell>
    );
  }

  return (
    <Shell title={t('title')}>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-surface-container-low px-5 py-4">
        <span className="text-body-medium text-on-surface-variant">
          {t('orderReference', { reference: order.reference })}
        </span>
        <span className="text-title-large text-primary">
          {formatMoney(order.totalCents, { currency: order.currency })}
        </span>
      </div>

      <PaymentFlow
        orderId={order.id}
        reference={order.reference}
        amountCents={order.payment.amountCents}
        currency={order.currency}
        // O telefone da conta poupa escrever; quem doa sem conta escreve-o.
        defaultPhone={user?.phone ?? null}
        isDonation={eDoacao}
      />
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface-container-low py-12 lg:py-20">
      <div className="container-page">
        <div className="mx-auto w-full max-w-xl">
          <h1 className="text-headline-medium text-on-surface">{title}</h1>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * Carrega o RESUMO da encomenda, nao o detalhe.
 *
 * O detalhe completo so e visivel ao dono ou a tesouraria -- quem doou de
 * forma anonima nao e dono de nada e levaria 404. O resumo e publico pelo id
 * e nao traz nome, telefone nem nota, por isso serve os dois casos sem expor
 * ninguem.
 */
async function loadOrder(orderId: string): Promise<OrderSummary | null> {
  try {
    return await publicApi<OrderSummary>(`/v1/churches/${CHURCH_SLUG}/orders/${orderId}/summary`);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}
