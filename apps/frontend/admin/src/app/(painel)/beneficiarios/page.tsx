import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { formatMoney } from '@igreja/shared';
import { BeneficiaryForm } from '@/components/forms/beneficiary-form';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Td, TableFrame, Th, Tr } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import { BENEFICIARY_KIND_LABELS } from '@/lib/labels';
import { listBalances } from '@/lib/revenue';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Beneficiarios' };

export default async function BeneficiariosPage() {
  await requireSession();

  let linhas;
  try {
    linhas = await listBalances();
  } catch (error) {
    return (
      <>
        <PageHeader title="Beneficiarios" />
        <Card>
          <ErrorState
            title="Nao foi possivel carregar os beneficiarios"
            message={errorMessage(error, 'A API nao respondeu.')}
          />
        </Card>
      </>
    );
  }

  const porLiquidar = linhas.reduce(
    (total, linha) => total + (linha.balance?.balanceCents ?? 0),
    0,
  );

  return (
    <>
      <PageHeader
        title="Beneficiarios"
        description="Quem pode receber dinheiro da igreja, e quanto lhe falta receber."
      />

      <details className="mb-4 rounded-md border border-outline-variant bg-surface">
        <summary className="state-layer flex cursor-pointer list-none items-center gap-2 rounded-md px-4 py-3 text-label-large text-primary sm:px-5">
          <Plus className="size-4" aria-hidden />
          Novo beneficiario
        </summary>
        <div className="border-t border-outline-variant px-4 py-4 sm:px-5">
          <BeneficiaryForm />
        </div>
      </details>

      <Card>
        <CardHeader
          title={`${linhas.length} ${linhas.length === 1 ? 'beneficiario' : 'beneficiarios'}`}
          description={`${formatMoney(porLiquidar)} por liquidar no total.`}
        />

        {linhas.length === 0 ? (
          <EmptyState
            title="Ainda nao ha beneficiarios"
            description="A igreja e criada como beneficiario por omissao quando a primeira receita e dividida."
          />
        ) : (
          <TableFrame>
            <thead>
              <tr>
                <Th>Nome</Th>
                <Th>Tipo</Th>
                <Th>Numero</Th>
                <Th align="right">Creditado</Th>
                <Th align="right">Ja pago</Th>
                <Th align="right">Por liquidar</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ beneficiary, balance }) => (
                <Tr key={beneficiary.id}>
                  <Td>
                    <span className="block text-on-surface">{beneficiary.name}</span>
                    {beneficiary.isChurchDefault ? (
                      <span className="block text-body-small text-on-surface-variant">
                        Beneficiario por omissao da igreja
                      </span>
                    ) : null}
                  </Td>
                  <Td>{BENEFICIARY_KIND_LABELS[beneficiary.kind]}</Td>
                  <Td className="text-on-surface-variant">{beneficiary.payoutPhone ?? '—'}</Td>

                  {/*
                    Saldo que nao carregou mostra um travessao e NAO zero.
                    Zero e uma afirmacao -- "nao ha nada a pagar" -- e e a
                    unica leitura que nao se pode arriscar quando a consulta
                    falhou. Ver o `allSettled` em `listBalances`.
                  */}
                  <Td money>{balance ? formatMoney(balance.creditedCents) : '—'}</Td>
                  <Td money>{balance ? formatMoney(balance.paidOutCents) : '—'}</Td>
                  <Td money className="text-label-large">
                    {balance ? formatMoney(balance.balanceCents) : '—'}
                  </Td>
                  <Td>
                    {!beneficiary.active ? (
                      <Badge label="Inactivo" />
                    ) : balance && balance.balanceCents > 0 ? (
                      <Link
                        href={`/liquidacoes?beneficiaryId=${beneficiary.id}`}
                        className="text-label-large text-primary"
                      >
                        Liquidar
                      </Link>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableFrame>
        )}
      </Card>
    </>
  );
}
