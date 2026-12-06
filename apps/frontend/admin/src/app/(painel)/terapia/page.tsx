import type { Metadata } from 'next';
import { Lock, Plus } from 'lucide-react';
import { formatMoney } from '@igreja/shared';
import { setTherapistStatusAction } from '@/app/actions/therapy';
import { TherapistForm } from '@/components/forms/therapist-form';
import { TherapistProfileForm } from '@/components/forms/therapist-profile-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, TextField } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { errorMessage } from '@/lib/api';
import { formatMinuteOfDay, WEEKDAYS } from '@/lib/labels';
import { requireSession } from '@/lib/session';
import { listTherapists } from '@/lib/therapy';
import type { Therapist } from '@/lib/types';

export const metadata: Metadata = { title: 'Terapia' };

export default async function TerapiaPage() {
  // CHURCH_ADMIN: aprovar quem atende e um acto da administracao da igreja,
  // nao da tesouraria.
  await requireSession('CHURCH_ADMIN');

  let psicologos: Therapist[];
  try {
    psicologos = await listTherapists();
  } catch (error) {
    return (
      <>
        <PageHeader title="Terapia" />
        <Card>
          <ErrorState
            title="Nao foi possivel carregar os psicologos"
            message={errorMessage(error, 'A API nao respondeu.')}
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Terapia"
        description="Quem atende em nome da igreja. Aprovar, pausar e corrigir o perfil publico."
      />

      {/*
        Este aviso nao e decoracao.
        Quem abre esta pagina espera encontrar a seccao inteira -- consultas,
        pedidos, quem pediu o que. Nao ha, e nao e uma funcionalidade em falta:
        o backend nao tem rota nenhuma que de a administracao da igreja acesso
        ao motivo de um pedido ou as notas de uma sessao. Dize-lo aqui poupa a
        procura e, sobretudo, impede que alguem a "resolva" mais tarde.
      */}
      <div className="mb-6 flex items-start gap-3 rounded-md border border-outline-variant bg-surface-container-low px-4 py-4">
        <Lock className="mt-0.5 size-5 shrink-0 text-on-surface-variant" aria-hidden />
        <div className="text-body-medium text-on-surface-variant">
          <p className="text-title-small text-on-surface">A administracao nao le consultas</p>
          <p className="mt-1">
            Gerir a seccao nao e autorizacao clinica. O motivo pelo qual alguem pediu ajuda e as
            notas de cada sessao sao do paciente e do psicologo que o atende -- nao ha, nesta pagina
            ou na API, forma de a administracao lhes chegar. Aqui aprova-se quem atende e corrige-se
            o que aparece no site.
          </p>
        </div>
      </div>

      <details className="mb-4 rounded-md border border-outline-variant bg-surface">
        <summary className="state-layer flex cursor-pointer list-none items-center gap-2 rounded-md px-4 py-3 text-label-large text-primary sm:px-5">
          <Plus className="size-4" aria-hidden />
          Registar voluntario
        </summary>
        <div className="border-t border-outline-variant px-4 py-4 sm:px-5">
          <TherapistForm />
        </div>
      </details>

      <Card>
        <CardHeader
          title={`${psicologos.length} a atender`}
          description="Esta lista e a que o site publico mostra."
        />

        {psicologos.length === 0 ? (
          <EmptyState
            title="Ninguem a atender"
            description="Registe um voluntario aqui em cima e active-o pelo identificador do perfil."
          />
        ) : (
          <ul className="divide-y divide-outline-variant">
            {psicologos.map((psicologo) => (
              <li key={psicologo.id} className="px-4 py-4 sm:px-5">
                <FichaDoPsicologo psicologo={psicologo} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/*
        Aprovar pelo identificador e nao por uma fila, porque fila nao ha: a
        listagem filtra por ACTIVE e a query nao aceita outro estado, por isso
        um voluntario por aprovar nao aparece em lado nenhum. O id vem na
        mensagem de sucesso de "Registar voluntario".

        Isto e um remendo honesto a espera de um `?status=` na API -- e
        preferivel a nao haver forma nenhuma de aprovar sem ir a base de dados.
      */}
      <Card className="mt-4">
        <CardHeader
          title="Aprovar um voluntario"
          description="Quem acaba de ser registado fica por aprovar e ainda nao aparece na lista acima."
        />
        <div className="px-4 py-4 sm:px-5">
          <form action={setTherapistStatusAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="status" value="ACTIVE" />
            <Field
              label="Identificador do perfil"
              htmlFor="therapistId"
              hint="Devolvido ao registar o voluntario."
              className="min-w-[18rem] flex-1"
            >
              <TextField
                id="therapistId"
                name="therapistId"
                required
                placeholder="clz8s6k1h0000qwer1234abcd"
              />
            </Field>
            <Button type="submit" variant="tonal" className="h-12">
              Activar
            </Button>
          </form>

          <p className="mt-3 text-body-small text-on-surface-variant">
            Enquanto a API nao aceitar um filtro por estado na listagem, nao ha fila de aprovacao --
            e o identificador e a unica forma de chegar a quem espera.
          </p>
        </div>
      </Card>
    </>
  );
}

function FichaDoPsicologo({ psicologo }: { psicologo: Therapist }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-title-small text-on-surface">{psicologo.displayName}</p>
          {psicologo.headline ? (
            <p className="mt-0.5 text-body-small text-on-surface-variant">{psicologo.headline}</p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge label="A atender" tone="positive" />
            {psicologo.onDuty ? <Badge label="De servico agora" tone="positive" /> : null}
            {psicologo.acceptsUrgent ? <Badge label="Aceita urgencias" /> : null}
            <Badge
              label={
                psicologo.priceCents === 0
                  ? 'Nao cobra'
                  : formatMoney(psicologo.priceCents, { currency: psicologo.currency })
              }
            />
            <Badge label={`${psicologo.sessionMinutes} min`} />
          </div>

          {psicologo.specialties.length > 0 ? (
            <p className="mt-2 text-body-small text-on-surface-variant">
              {psicologo.specialties.join(' · ')}
            </p>
          ) : null}

          {psicologo.availability.length > 0 ? (
            <p className="mt-1 text-body-small text-on-surface-variant">
              {psicologo.availability
                .map(
                  (janela) =>
                    `${WEEKDAYS[janela.weekday]} ${formatMinuteOfDay(janela.startMinute)}–${formatMinuteOfDay(janela.endMinute)}`,
                )
                .join(' · ')}
            </p>
          ) : (
            <p className="mt-1 text-body-small text-on-surface-variant">
              Sem horario definido -- so aceita urgencias ou marcacoes fora de janela.
            </p>
          )}
        </div>

        {/*
          Pausar e nao apagar: um psicologo que para de atender durante uns
          meses tem consultas passadas agarradas ao perfil. PAUSED tira-o do
          site e deixa o historico de pe.
        */}
        <form action={setTherapistStatusAction} className="shrink-0">
          <input type="hidden" name="therapistId" value={psicologo.id} />
          <input type="hidden" name="status" value="PAUSED" />
          <Button type="submit" variant="outlined">
            Pausar
          </Button>
        </form>
      </div>

      <details>
        <summary className="cursor-pointer list-none text-label-large text-primary">
          Editar perfil
        </summary>
        <div className="pt-4">
          <TherapistProfileForm psicologo={psicologo} />
        </div>
      </details>
    </div>
  );
}
