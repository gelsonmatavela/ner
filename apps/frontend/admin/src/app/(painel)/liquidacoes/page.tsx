import type { Metadata } from 'next';
import {
  formatDateTime,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from '@igreja/shared';
import { PayoutForm } from '@/components/forms/payout-form';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField } from '@/components/ui/field';
import { FilterBar, FilterField } from '@/components/ui/filter-bar';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Td, TableFrame, Th, Tr } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import { PAYOUT_STATUS_LABELS, PAYOUT_STATUS_TONES } from '@/lib/labels';
import { listBalances, listPayouts } from '@/lib/revenue';
import { requireSession } from '@/lib/session';
import type { PayoutStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Liquidacoes' };

const ESTADOS = Object.keys(PAYOUT_STATUS_LABELS) as PayoutStatus[];

export default async function LiquidacoesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string; beneficiaryId?: string }>;
}) {
  await requireSession();

  const params = await searchParams;
  const page = Number(params.page) > 1 ? Number(params.page) : 1;
  const status =
    params.status && ESTADOS.includes(params.status as PayoutStatus)
      ? (params.status as PayoutStatus)
      : undefined;

  /*
   * As duas leituras em `allSettled`: o formulario precisa dos saldos e a
   * tabela das liquidacoes, mas uma nao depende da outra. Se os saldos
   * falharem, o historico continua a ver-se -- e e o historico que se vem
   * consultar quando alguem pergunta "ja pagaram ao coro?".
   */
  const [saldos, liquidacoes] = await Promise.allSettled([
    listBalances(),
    listPayouts({ page, pageSize: 20, status, beneficiaryId: params.beneficiaryId }),
  ]);

  return (
    <>
      <PageHeader
        title="Liquidacoes"
        description="Entregar a cada beneficiario o que a divisao das receitas lhe creditou."
      />

      <Card className="mb-4">
        <CardHeader
          title="Nova liquidacao"
          description="O valor sai do saldo do beneficiario e e enviado pela gateway."
        />
        <div className="px-4 py-4 sm:px-5">
          {saldos.status === 'fulfilled' ? (
            <PayoutForm
              opcoes={saldos.value
                // Sem saldo nao ha nada para liquidar; na lista so atrapalham.
                .filter((linha) => (linha.balance?.balanceCents ?? 0) > 0)
                .map((linha) => ({
                  id: linha.beneficiary.id,
                  name: linha.beneficiary.name,
                  balanceCents: linha.balance?.balanceCents ?? 0,
                  payoutPhone: linha.beneficiary.payoutPhone,
                }))}
              preSeleccionado={params.beneficiaryId}
            />
          ) : (
            <ErrorState
              title="Nao foi possivel carregar os saldos"
              message={errorMessage(saldos.reason, 'A API nao respondeu.')}
            />
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title={
            liquidacoes.status === 'fulfilled'
              ? `${liquidacoes.value.meta.total} ${liquidacoes.value.meta.total === 1 ? 'liquidacao' : 'liquidacoes'}`
              : 'Historico'
          }
        />

        <FilterBar action="/liquidacoes">
          <FilterField label="Estado" htmlFor="status">
            <SelectField id="status" name="status" defaultValue={status ?? ''}>
              <option value="">Todos</option>
              {ESTADOS.map((estado) => (
                <option key={estado} value={estado}>
                  {PAYOUT_STATUS_LABELS[estado]}
                </option>
              ))}
            </SelectField>
          </FilterField>
        </FilterBar>

        {liquidacoes.status !== 'fulfilled' ? (
          <ErrorState
            title="Nao foi possivel carregar o historico"
            message={errorMessage(liquidacoes.reason, 'A API nao respondeu.')}
          />
        ) : liquidacoes.value.data.length === 0 ? (
          <EmptyState
            title={status ? 'Nada com este estado' : 'Ainda nao houve liquidacoes'}
            description="Quando um beneficiario tiver saldo, liquide-o aqui em cima."
          />
        ) : (
          <TableFrame>
            <thead>
              <tr>
                <Th>Referencia</Th>
                <Th>Beneficiario</Th>
                <Th>Estado</Th>
                <Th>Metodo</Th>
                <Th>Destino</Th>
                <Th align="right">Valor</Th>
                <Th>Quando</Th>
              </tr>
            </thead>
            <tbody>
              {liquidacoes.value.data.map((payout) => (
                <Tr key={payout.id}>
                  <Td className="whitespace-nowrap">{payout.reference}</Td>
                  <Td>{payout.beneficiaryName}</Td>
                  <Td>
                    <Badge
                      label={PAYOUT_STATUS_LABELS[payout.status]}
                      tone={PAYOUT_STATUS_TONES[payout.status]}
                    />
                    {/*
                      A razao da falha aparece na tabela e nao atras de um
                      clique: sem ela, uma liquidacao falhada e so uma linha
                      vermelha, e ninguem sabe se foi o numero errado ou a
                      gateway em baixo.
                    */}
                    {payout.failureReason ? (
                      <span className="mt-1 block max-w-[16rem] text-body-small text-error">
                        {payout.failureReason}
                      </span>
                    ) : null}
                  </Td>
                  <Td>{PAYMENT_METHOD_LABELS[payout.method as PaymentMethod] ?? payout.method}</Td>
                  <Td className="text-on-surface-variant">{payout.destination ?? '—'}</Td>
                  <Td money>{formatMoney(payout.amountCents)}</Td>
                  <Td className="whitespace-nowrap text-on-surface-variant">
                    {formatDateTime(payout.paidAt ?? payout.createdAt)}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableFrame>
        )}

        {liquidacoes.status === 'fulfilled' ? (
          <Pagination
            meta={liquidacoes.value.meta}
            basePath="/liquidacoes"
            params={{ status, beneficiaryId: params.beneficiaryId }}
          />
        ) : null}
      </Card>
    </>
  );
}
