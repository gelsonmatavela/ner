import type { Metadata } from 'next';
import Link from 'next/link';
import {
  formatDateTime,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from '@igreja/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { FilterBar, FilterField } from '@/components/ui/filter-bar';
import { SelectField } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Td, TableFrame, Th, Tr } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
  SOURCE_LABELS,
} from '@/lib/labels';
import { listOrders } from '@/lib/revenue';
import { requireSession } from '@/lib/session';
import type { OrderStatus, RevenueSource } from '@/lib/types';

export const metadata: Metadata = { title: 'Encomendas' };

const FONTES = Object.keys(SOURCE_LABELS) as RevenueSource[];
const ESTADOS = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

/** So aceita valores que a API conhece -- um `?status=xpto` nao vira um 400. */
function pick<T extends string>(valor: string | undefined, validos: T[]): T | undefined {
  return valor && (validos as string[]).includes(valor) ? (valor as T) : undefined;
}

export default async function EncomendasPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; source?: string; status?: string }>;
}) {
  await requireSession();

  const params = await searchParams;
  const page = Number(params.page) > 1 ? Number(params.page) : 1;
  const source = pick(params.source, FONTES);
  const status = pick(params.status, ESTADOS);

  let resultado;
  try {
    resultado = await listOrders({ page, pageSize: 20, source, status });
  } catch (error) {
    return (
      <>
        <PageHeader title="Encomendas" />
        <Card>
          <ErrorState
            title="Nao foi possivel carregar as encomendas"
            message={errorMessage(error, 'A API nao respondeu.')}
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Encomendas"
        description="Tudo o que entrou: doacoes, compras, bilhetes e inscricoes."
      />

      <Card>
        <CardHeader
          title={`${resultado.meta.total} ${resultado.meta.total === 1 ? 'encomenda' : 'encomendas'}`}
        />

        <FilterBar action="/encomendas">
          <FilterField label="Fonte" htmlFor="source">
            <SelectField id="source" name="source" defaultValue={source ?? ''}>
              <option value="">Todas</option>
              {FONTES.map((fonte) => (
                <option key={fonte} value={fonte}>
                  {SOURCE_LABELS[fonte]}
                </option>
              ))}
            </SelectField>
          </FilterField>

          <FilterField label="Estado" htmlFor="status">
            <SelectField id="status" name="status" defaultValue={status ?? ''}>
              <option value="">Todos</option>
              {ESTADOS.map((estado) => (
                <option key={estado} value={estado}>
                  {ORDER_STATUS_LABELS[estado]}
                </option>
              ))}
            </SelectField>
          </FilterField>
        </FilterBar>

        {resultado.data.length === 0 ? (
          <EmptyState
            title={source || status ? 'Nada com estes filtros' : 'Ainda nao ha encomendas'}
            description={
              source || status
                ? 'Tente outra combinacao, ou limpe os filtros para ver tudo.'
                : 'Assim que alguem doar, comprar ou se inscrever, aparece aqui.'
            }
          />
        ) : (
          <TableFrame>
            <thead>
              <tr>
                <Th>Referencia</Th>
                <Th>Fonte</Th>
                <Th>Quem</Th>
                <Th>Estado</Th>
                <Th>Pagamento</Th>
                <Th align="right">Valor</Th>
                <Th>Criada</Th>
              </tr>
            </thead>
            <tbody>
              {resultado.data.map((ordem) => (
                <Tr key={ordem.id}>
                  <Td>
                    <Link href={`/encomendas/${ordem.id}`} className="text-primary">
                      {ordem.reference}
                    </Link>
                  </Td>
                  <Td>{SOURCE_LABELS[ordem.source]}</Td>
                  <Td className="text-on-surface-variant">
                    {/* Uma doacao pode ser anonima: nesse caso nao ha nome. */}
                    {ordem.buyerName ?? 'Anonimo'}
                    {ordem.buyerPhone ? (
                      <span className="block text-body-small">{ordem.buyerPhone}</span>
                    ) : null}
                  </Td>
                  <Td>
                    <Badge
                      label={ORDER_STATUS_LABELS[ordem.status]}
                      tone={ORDER_STATUS_TONES[ordem.status]}
                    />
                  </Td>
                  <Td>
                    {ordem.payment ? (
                      <>
                        <Badge
                          label={PAYMENT_STATUS_LABELS[ordem.payment.status]}
                          tone={PAYMENT_STATUS_TONES[ordem.payment.status]}
                        />
                        <span className="mt-1 block text-body-small text-on-surface-variant">
                          {PAYMENT_METHOD_LABELS[ordem.payment.method as PaymentMethod] ??
                            ordem.payment.method}
                        </span>
                      </>
                    ) : (
                      <span className="text-on-surface-variant">—</span>
                    )}
                  </Td>
                  <Td money>{formatMoney(ordem.totalCents, { currency: ordem.currency })}</Td>
                  <Td className="whitespace-nowrap text-on-surface-variant">
                    {formatDateTime(ordem.createdAt)}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableFrame>
        )}

        <Pagination meta={resultado.meta} basePath="/encomendas" params={{ source, status }} />
      </Card>
    </>
  );
}
