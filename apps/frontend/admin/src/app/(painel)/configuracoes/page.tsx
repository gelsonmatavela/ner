import type { Metadata } from 'next';
import { formatDate } from '@igreja/shared';
import { ROLE_LABELS } from '@igreja/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/states';
import { errorMessage } from '@/lib/api';
import { getChurch } from '@/lib/churches';
import { gatewayHealthSafe } from '@/lib/revenue';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Configuracoes' };

/**
 * O que esta configurado.
 *
 * SO DE LEITURA, e nao por preguica: o backend nao tem rota para alterar uma
 * igreja (ha `POST /churches` e os dois `GET`, mais nada). Mostrar campos
 * editaveis que nao gravam seria pior do que nao os mostrar -- alguem
 * corrigia a morada, carregava em guardar e ia-se embora convencido.
 */
export default async function ConfiguracoesPage() {
  const { user, role } = await requireSession();

  const [igreja, gateway] = await Promise.allSettled([getChurch(), gatewayHealthSafe()]);

  return (
    <>
      <PageHeader
        title="Configuracoes"
        description="O que esta configurado nesta instalacao. Alterar ainda e trabalho de backend."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Igreja" />
          {igreja.status === 'fulfilled' ? (
            <dl className="grid grid-cols-1 gap-3 px-4 py-4 text-body-medium sm:grid-cols-2 sm:px-5">
              <Linha rotulo="Nome" valor={igreja.value.name} />
              <Linha rotulo="Endereco no site" valor={`/${igreja.value.slug}`} />
              <Linha rotulo="Nome legal" valor={igreja.value.legalName} />
              <Linha rotulo="Estado" valor={igreja.value.status} />
              <Linha rotulo="Email" valor={igreja.value.email} />
              <Linha rotulo="Telefone" valor={igreja.value.phone} />
              <Linha rotulo="Morada" valor={igreja.value.address} />
              <Linha
                rotulo="Cidade"
                valor={[igreja.value.city, igreja.value.province].filter(Boolean).join(', ')}
              />
              <Linha rotulo="Moeda" valor={igreja.value.currency} />
              <Linha rotulo="Fuso horario" valor={igreja.value.timezone} />
              <Linha rotulo="Criada" valor={formatDate(igreja.value.createdAt)} />
            </dl>
          ) : (
            <ErrorState
              title="Nao foi possivel carregar a igreja"
              message={errorMessage(igreja.reason, 'A API nao respondeu.')}
            />
          )}
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title="A sua sessao" />
            <dl className="grid grid-cols-1 gap-3 px-4 py-4 text-body-medium sm:grid-cols-2 sm:px-5">
              <Linha rotulo="Nome" valor={user.name} />
              <Linha rotulo="Email" valor={user.email} />
              <Linha rotulo="Papel nesta igreja" valor={ROLE_LABELS[role]} />
              <Linha rotulo="Super administrador" valor={user.isSuperAdmin ? 'Sim' : 'Nao'} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Gateway de pagamentos" description="NetShop." />
            <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
              {gateway.status === 'fulfilled' && gateway.value ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      label={gateway.value.configured ? 'Configurada' : 'Sem credenciais'}
                      tone={gateway.value.configured ? 'positive' : 'neutral'}
                    />
                    <Badge
                      label={gateway.value.reachable ? 'A responder' : 'Sem resposta'}
                      tone={gateway.value.reachable ? 'positive' : 'negative'}
                    />
                    {gateway.value.canonicalHost === false ? (
                      <Badge label="Endereco nao canonico" tone="negative" />
                    ) : null}
                  </div>
                  <p className="text-body-medium text-on-surface-variant">
                    {gateway.value.message}
                  </p>
                  <p className="break-all text-body-small text-on-surface-variant">
                    {gateway.value.baseUrl}
                  </p>
                </>
              ) : (
                <p className="text-body-medium text-on-surface-variant">
                  O diagnostico da gateway nao respondeu.
                </p>
              )}

              {/*
                Este aviso vale a repeticao: a API do NetShop nao tem ambiente
                de testes. Com as credenciais preenchidas, qualquer liquidacao
                feita a partir daqui move dinheiro a serio.
              */}
              <p className="mt-2 rounded-sm bg-error-container px-3 py-2 text-body-small text-on-error-container">
                O NetShop nao tem ambiente de testes. Com credenciais preenchidas, qualquer
                pagamento ou liquidacao feito neste painel move dinheiro real.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string | null | undefined }) {
  return (
    <div>
      <dt className="text-label-medium text-on-surface-variant">{rotulo}</dt>
      <dd className="break-words text-on-surface">{valor || '—'}</dd>
    </div>
  );
}
