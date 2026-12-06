'use client';

import { useState, useTransition } from 'react';
import { AlertCircle, CalendarCheck, CalendarX, Video } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { confirmAppointmentAction } from '@/app/actions/therapist';
import { Button, LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Appointment } from '@/lib/types';

/**
 * A agenda de quem atende.
 *
 * Cada marcacao mostra o que o psicologo pode fazer com ela AGORA, e so isso:
 *
 *   ACCEPTED     falta combinar a hora -> confirmar
 *   CONFIRMED    hora fechada           -> entrar na sala, quando abrir
 *   IN_PROGRESS  a decorrer             -> entrar na sala
 *
 * O motivo que o paciente escreveu aparece aqui, porque esta consulta e desta
 * pessoa. Na fila de urgencias, antes de assumir, nao aparecia.
 */
export function AgendaList({ items }: { items: Appointment[] }) {
  const t = useTranslations('therapist.agenda');
  const [erro, setErro] = useState<string | null>(null);

  const abertas = items.filter(
    (m) => !['COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW'].includes(m.status),
  );

  if (abertas.length === 0) {
    return (
      <Card variant="outlined" className="p-8 text-center">
        <CalendarX className="mx-auto size-10 text-on-surface-variant" aria-hidden />
        <p className="mt-3 text-body-medium text-on-surface-variant">{t('empty')}</p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {erro ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-body-medium">{erro}</p>
        </div>
      ) : null}

      {abertas.map((marcacao) => (
        <LinhaDaAgenda key={marcacao.id} marcacao={marcacao} onError={setErro} />
      ))}
    </div>
  );
}

function LinhaDaAgenda({
  marcacao,
  onError,
}: {
  marcacao: Appointment;
  onError: (mensagem: string) => void;
}) {
  const t = useTranslations('therapist.agenda');
  const [aConfirmar, iniciar] = useTransition();
  const [quando, setQuando] = useState(paraCampo(marcacao.scheduledFor));

  return (
    <Card variant="outlined" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-title-small text-on-surface">
            {marcacao.scheduledFor ? formatarData(marcacao.scheduledFor) : t('noTime')}
          </p>
          <p className="mt-1 text-body-small text-on-surface-variant">
            {marcacao.reference} · {t(`status.${marcacao.status}` as 'status.ACCEPTED')}
            {marcacao.kind === 'URGENT' ? ` · ${t('urgent')}` : ''}
          </p>
        </div>

        {/* O botao da sala so existe quando o backend devolve o nome -- e ele
            que decide que a sala abriu, dez minutos antes da hora. */}
        {marcacao.videoRoom ? (
          <LinkButton href={`/psicologo/sessao/${marcacao.id}`} variant="filled">
            <Video className="size-4" aria-hidden />
            {t('enterRoom')}
          </LinkButton>
        ) : null}
      </div>

      {marcacao.reason ? (
        <p className="mt-4 rounded-sm bg-surface-container px-4 py-3 text-body-medium text-on-surface-variant">
          {marcacao.reason}
        </p>
      ) : null}

      {marcacao.status === 'ACCEPTED' ? (
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-outline-variant pt-4">
          <label className="flex flex-col gap-1">
            <span className="text-label-medium text-on-surface-variant">{t('setTime')}</span>
            <input
              type="datetime-local"
              value={quando}
              onChange={(event) => setQuando(event.target.value)}
              className="rounded-sm border border-outline bg-surface px-3 py-2 text-body-medium text-on-surface outline-none focus:border-primary"
            />
          </label>

          <Button
            variant="filled"
            disabled={aConfirmar || !quando}
            onClick={() =>
              iniciar(async () => {
                // O campo da-nos a hora local; a consulta e na Beira.
                const iso = new Date(`${quando}:00+02:00`).toISOString();
                const resultado = await confirmAppointmentAction(marcacao.id, iso);
                if (resultado.error) onError(resultado.error);
              })
            }
          >
            <CalendarCheck className="size-4" aria-hidden />
            {aConfirmar ? t('confirming') : t('confirm')}
          </Button>
          <p className="text-body-small text-on-surface-variant">{t('timezone')}</p>
        </div>
      ) : null}
    </Card>
  );
}

/** ISO -> valor de um `datetime-local`, em hora da Beira. */
function paraCampo(iso: string | null): string {
  if (!iso) return '';
  const data = new Date(iso);
  const maputo = new Date(data.getTime() + 2 * 60 * 60_000);
  return maputo.toISOString().slice(0, 16);
}

function formatarData(iso: string): string {
  return new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Maputo',
  }).format(new Date(iso));
}
