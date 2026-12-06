import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import {
  formatDateTime,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from '@igreja/shared';
import { ConfirmPaymentForm } from '@/components/forms/confirm-payment-form';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Td, TableFrame, Th, Tr } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import {
  DONATION_PURPOSE_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
  SOURCE_LABELS,
} from '@/lib/labels';
import { getOrder } from '@/lib/revenue';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Encomenda' };

export default async function EncomendaPage({ params }: { params: Promise<{ orderId: string }> }) {
  await requireSession();
  const { orderId } = await params;

  let ordem;
  try {
    ordem = await getOrder(orderId);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }

  const porPagar = ordem.status === 'PENDING';

  return (
    <>
      <Link
        href="/encomendas"
        className="mb-4 inline-flex items-center gap-2 text-label-large text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Encomendas
      </Link>

      <PageHeader
        title={ordem.reference}
        description={`${SOURCE_LABELS[ordem.source]} · criada a ${formatDateTime(ordem.createdAt)}`}
        action={
          <Badge
            label={ORDER_STATUS_LABELS[ordem.status]}
            tone={ORDER_STATUS_TONES[ordem.status]}
          />
        }
      />

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Linhas" />
            <TableFrame>
              <thead>
                <tr>
                  <Th>Descricao</Th>
                  <Th align="right">Qtd.</Th>
                  <Th align="right">Unitario</Th>
                  <Th align="right">Total</Th>
                </tr>
              </thead>
              <tbody>
                {ordem.items.map((linha) => (
                  <Tr key={linha.id}>
                    <Td>
                      {linha.description}
                      {linha.donationPurpose ? (
                        <span className="mt-1 block text-body-small text-on-surface-variant">
                          {DONATION_PURPOSE_LABELS[linha.donationPurpose]}
                        </span>
                      ) : null}
                    </Td>
                    <Td money>{linha.quantity}</Td>
                    <Td money>{formatMoney(linha.unitPriceCents, { currency: ordem.currency })}</Td>
                    <Td money>{formatMoney(linha.totalCents, { currency: ordem.currency })}</Td>
                  </Tr>
                ))}
                <tr>
                  <Td className="text-label-large">Total</Td>
                  <Td money />
                  <Td money />
                  <Td money className="text-label-large">
                    {formatMoney(ordem.totalCents, { currency: ordem.currency })}
                  </Td>
                </tr>
              </tbody>
            </TableFrame>
          </Card>

          {/*
            As divisoes mostram-se sempre, mesmo por confirmar. E aqui que se
            ve a quem o dinheiro vai parar antes de la ir -- depois de
            creditado, discutir a percentagem ja e tarde.
          */}
          <Card>
            <CardHeader
              title="Divisao por beneficiario"
              description="Como esta receita se reparte quando o pagamento for confirmado."
            />
            {ordem.items.every((linha) => linha.splits.length === 0) ? (
              <p className="px-4 py-6 text-body-medium text-on-surface-variant sm:px-5">
                Sem divisoes: a receita fica toda para a igreja.
              </p>
            ) : (
              <TableFrame>
                <thead>
                  <tr>
                    <Th>Beneficiario</Th>
                    <Th>Linha</Th>
                    <Th align="right">Parte</Th>
                    <Th align="right">Valor</Th>
                  </tr>
                </thead>
                <tbody>
                  {ordem.items.flatMap((linha) =>
                    linha.splits.map((parte) => (
                      <Tr key={`${linha.id}-${parte.beneficiaryId}`}>
                        <Td>{parte.beneficiaryName}</Td>
                        <Td className="text-on-surface-variant">{linha.description}</Td>
                        {/* Pontos base: 7000 = 70%. */}
                        <Td money>{(parte.basisPoints / 100).toFixed(2)}%</Td>
                        <Td money>
                          {formatMoney(parte.amountCents, { currency: ordem.currency })}
                        </Td>
                      </Tr>
                    )),
                  )}
                </tbody>
              </TableFrame>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="Quem" />
            <dl className="flex flex-col gap-3 px-4 py-4 text-body-medium sm:px-5">
              <div>
                <dt className="text-label-medium text-on-surface-variant">Nome</dt>
                <dd className="text-on-surface">{ordem.buyerName ?? 'Anonimo'}</dd>
              </div>
              <div>
                <dt className="text-label-medium text-on-surface-variant">Telefone</dt>
                <dd className="text-on-surface">{ordem.buyerPhone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-label-medium text-on-surface-variant">Confirmada</dt>
                <dd className="text-on-surface">
                  {ordem.confirmedAt ? formatDateTime(ordem.confirmedAt) : '—'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Pagamento" />
            {ordem.payment ? (
              <dl className="flex flex-col gap-3 px-4 py-4 text-body-medium sm:px-5">
                <div>
                  <dt className="text-label-medium text-on-surface-variant">Estado</dt>
                  <dd className="mt-1">
                    <Badge
                      label={PAYMENT_STATUS_LABELS[ordem.payment.status]}
                      tone={PAYMENT_STATUS_TONES[ordem.payment.status]}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-label-medium text-on-surface-variant">Metodo</dt>
                  <dd className="text-on-surface">
                    {PAYMENT_METHOD_LABELS[ordem.payment.method as PaymentMethod] ??
                      ordem.payment.method}
                  </dd>
                </div>
                <div>
                  <dt className="text-label-medium text-on-surface-variant">Referencia</dt>
                  <dd className="break-all text-on-surface">{ordem.payment.providerRef ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-label-medium text-on-surface-variant">Pago a</dt>
                  <dd className="text-on-surface">
                    {ordem.payment.paidAt ? formatDateTime(ordem.payment.paidAt) : '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="px-4 py-4 text-body-medium text-on-surface-variant sm:px-5">
                Ainda nao foi iniciado nenhum pagamento para esta encomenda.
              </p>
            )}
          </Card>

          {porPagar ? (
            <Card>
              <CardHeader
                title="Confirmar a mao"
                description="Para numerario, transferencia, ou quando o dinheiro chegou mas a gateway nao avisou."
              />
              <div className="px-4 py-4 sm:px-5">
                <ConfirmPaymentForm orderId={ordem.id} />
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
