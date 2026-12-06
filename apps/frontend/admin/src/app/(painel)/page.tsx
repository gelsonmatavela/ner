import type { Metadata } from 'next';
import Link from 'next/link';
import { Banknote, Clock, Receipt, Wallet } from 'lucide-react';
import { formatDateTime, formatMoney } from '@igreja/shared';
import { BarBreakdown } from '@/components/dashboard/bar-breakdown';
import { StatTile } from '@/components/dashboard/stat-tile';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Td, TableFrame, Th, Tr } from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import {
  BENEFICIARY_KIND_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  SOURCE_LABELS,
} from '@/lib/labels';
import { gatewayHealthSafe, getRevenueSummary, listBalances, listOrders } from '@/lib/revenue';
import { requireSession } from '@/lib/session';
import type { Order, RevenueSummary } from '@/lib/types';

export const metadata: Metadata = { title: 'Resumo' };

/**
 * O resumo da igreja.
 *
 * As quatro leituras vao em `allSettled` e nao em `all`: se o resumo de
 * receita falhar, as encomendas recentes continuam a aparecer. Um painel que
 * fica em branco inteiro porque uma consulta das quatro falhou nao diz a
 * ninguem o que esta avariado -- e tira-lhe tambem o que estava bom.
 */
export default async function ResumoPage() {
  await requireSession();

  const [resumo, encomendas, saldos, gateway] = await Promise.allSettled([
    getRevenueSummary(),
    listOrders({ pageSize: 8 }),
    listBalances(),
    gatewayHealthSafe(),
  ]);

  const porLiquidar =
    saldos.status === 'fulfilled'
      ? saldos.value.reduce((total, linha) => total + (linha.balance?.balanceCents ?? 0), 0)
      : null;

  return (
    <>
      <PageHeader
        title="Resumo"
        description="O que entrou, de onde veio e o que ainda falta entregar a quem tem direito."
      />

      {resumo.status === 'fulfilled' ? (
        <Numeros resumo={resumo.value} porLiquidar={porLiquidar} />
      ) : (
        <Card className="mb-6">
          <ErrorState
            title="Nao foi possivel carregar as contas"
            message={errorMessage(resumo.reason, 'A API nao respondeu.')}
          />
        </Card>
      )}

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="De onde veio" description="Receita confirmada por fonte." />
          {resumo.status === 'fulfilled' ? (
            <BarBreakdown
              emptyLabel="Ainda nao ha receita confirmada."
              rows={resumo.value.bySource.map((linha) => ({
                key: linha.source,
                label: SOURCE_LABELS[linha.source],
                valueCents: linha.totalCents,
                detail: linha.orderCount === 1 ? '1 encomenda' : `${linha.orderCount} encomendas`,
              }))}
            />
          ) : (
            <ErrorState title="Sem dados" message="O resumo de receita nao carregou." />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Para quem foi"
            description="Quanto ja foi creditado a cada beneficiario."
          />
          {resumo.status === 'fulfilled' ? (
            <BarBreakdown
              emptyLabel="Ainda nao ha nada creditado."
              rows={resumo.value.byBeneficiary.map((linha) => ({
                key: linha.beneficiaryId,
                label: linha.beneficiaryName,
                valueCents: linha.creditedCents,
                detail: BENEFICIARY_KIND_LABELS[linha.kind],
              }))}
            />
          ) : (
            <ErrorState title="Sem dados" message="O resumo de receita nao carregou." />
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Ultimas encomendas"
          action={
            <Link href="/encomendas" className="text-label-large text-primary">
              Ver todas
            </Link>
          }
        />
        {encomendas.status === 'fulfilled' ? (
          <UltimasEncomendas ordens={encomendas.value.data} />
        ) : (
          <ErrorState
            title="Nao foi possivel carregar as encomendas"
            message={errorMessage(encomendas.reason, 'A API nao respondeu.')}
          />
        )}
      </Card>

      <Card>
        <CardHeader title="Gateway de pagamentos" description="Ligacao ao NetShop." />
        <EstadoDaGateway estado={gateway.status === 'fulfilled' ? gateway.value : null} />
      </Card>
    </>
  );
}

function Numeros({ resumo, porLiquidar }: { resumo: RevenueSummary; porLiquidar: number | null }) {
  const encomendas = resumo.bySource.reduce((total, linha) => total + linha.orderCount, 0);

  return (
    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        emphasis
        icon={Wallet}
        label="Recebido"
        value={formatMoney(resumo.confirmedTotalCents)}
        hint="Pagamentos confirmados."
      />
      <StatTile
        icon={Clock}
        label="Por receber"
        value={formatMoney(resumo.pendingTotalCents)}
        hint="Encomendas criadas que ainda nao foram pagas."
      />
      <StatTile
        icon={Banknote}
        label="Por liquidar"
        value={porLiquidar === null ? '—' : formatMoney(porLiquidar)}
        hint={
          porLiquidar === null
            ? 'Os saldos nao carregaram.'
            : 'Saldo dos beneficiarios a espera de pagamento.'
        }
      />
      <StatTile
        icon={Receipt}
        label="Encomendas confirmadas"
        value={String(encomendas)}
        hint="Desde o inicio."
      />
    </div>
  );
}

function UltimasEncomendas({ ordens }: { ordens: Order[] }) {
  if (ordens.length === 0) {
    return (
      <EmptyState
        title="Ainda nao ha encomendas"
        description="Assim que alguem doar, comprar ou se inscrever, aparece aqui."
      />
    );
  }

  return (
    <TableFrame>
      <thead>
        <tr>
          <Th>Referencia</Th>
          <Th>Fonte</Th>
          <Th>Quem</Th>
          <Th>Estado</Th>
          <Th align="right">Valor</Th>
          <Th>Criada</Th>
        </tr>
      </thead>
      <tbody>
        {ordens.map((ordem) => (
          <Tr key={ordem.id}>
            <Td>
              <Link href={`/encomendas/${ordem.id}`} className="text-primary">
                {ordem.reference}
              </Link>
            </Td>
            <Td>{SOURCE_LABELS[ordem.source]}</Td>
            {/* Uma doacao pode ser anonima: nesse caso nao ha nome nenhum. */}
            <Td className="text-on-surface-variant">{ordem.buyerName ?? 'Anonimo'}</Td>
            <Td>
              <Badge
                label={ORDER_STATUS_LABELS[ordem.status]}
                tone={ORDER_STATUS_TONES[ordem.status]}
              />
            </Td>
            <Td money>{formatMoney(ordem.totalCents, { currency: ordem.currency })}</Td>
            <Td className="whitespace-nowrap text-on-surface-variant">
              {formatDateTime(ordem.createdAt)}
            </Td>
          </Tr>
        ))}
      </tbody>
    </TableFrame>
  );
}

/**
 * O estado da gateway em palavras.
 *
 * `canonicalHost: false` tem destaque proprio porque e a avaria que mais
 * tempo rouba: a API responde, as credenciais estao certas, e mesmo assim
 * nenhum pagamento passa -- porque o endereco configurado nao e o canonico.
 */
function EstadoDaGateway({ estado }: { estado: Awaited<ReturnType<typeof gatewayHealthSafe>> }) {
  if (!estado) {
    return (
      <ErrorState
        title="Nao foi possivel contactar a gateway"
        message="O backend nao respondeu ao diagnostico. Os pagamentos pela gateway podem estar parados."
      />
    );
  }

  if (!estado.configured) {
    return (
      <div className="px-4 py-5 sm:px-5">
        <Badge label="Sem credenciais" />
        <p className="mt-2 text-body-medium text-on-surface-variant">
          A gateway nao esta configurada, por isso os pagamentos sao confirmados a mao na pagina de
          cada encomenda. Para ligar, preencha as tres credenciais do NetShop no{' '}
          <code className="text-body-small">.env</code> do backend.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 px-4 py-5 sm:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          label={estado.reachable ? 'A responder' : 'Sem resposta'}
          tone={estado.reachable ? 'positive' : 'negative'}
        />
        {estado.canonicalHost === false ? (
          <Badge label="Endereco nao canonico" tone="negative" />
        ) : null}
      </div>

      <p className="text-body-medium text-on-surface-variant">{estado.message}</p>
      <p className="text-body-small text-on-surface-variant">{estado.baseUrl}</p>

      {estado.canonicalHost === false ? (
        <p className="text-body-small text-error">
          O endereco configurado nao e o canonico do NetShop. Enquanto assim for, os pagamentos
          falham sem explicacao util.
        </p>
      ) : null}
    </div>
  );
}
