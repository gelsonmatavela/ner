'use client';

import { useState, useTransition } from 'react';
import { AlertCircle, NotebookPen, Play, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { endSessionAction, saveNotesAction, startSessionAction } from '@/app/actions/therapist';
import { Button } from '@/components/ui/button';
import type { AppointmentStatus } from '@/lib/types';

/**
 * Os controlos da sessao. So do lado do psicologo.
 *
 * Abrir a sessao e um acto dele: e o sinal, para o paciente, de que ja esta
 * la. Fechar apaga a sala -- um nome de sala que sobrevive a consulta e uma
 * porta que fica aberta.
 *
 * As notas ficam aqui, ao lado do video, porque e aqui que se escrevem. Nao
 * saem para o paciente por caminho nenhum; quem o garante e o backend.
 */
export function SessionControls({
  appointmentId,
  status,
}: {
  appointmentId: string;
  status: AppointmentStatus;
}) {
  const t = useTranslations('therapist.session');
  const [erro, setErro] = useState<string | null>(null);
  const [notas, setNotas] = useState('');
  const [guardadas, setGuardadas] = useState(false);
  const [aProcessar, iniciar] = useTransition();

  function correr(accao: () => Promise<{ error?: string }>) {
    setErro(null);
    iniciar(async () => {
      const resultado = await accao();
      if (resultado.error) setErro(resultado.error);
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-surface p-6 shadow-level1">
      {erro ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-body-medium">{erro}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {status === 'CONFIRMED' ? (
          <Button
            variant="filled"
            disabled={aProcessar}
            onClick={() => correr(() => startSessionAction(appointmentId))}
          >
            <Play className="size-4" aria-hidden />
            {t('start')}
          </Button>
        ) : null}

        {status === 'IN_PROGRESS' ? (
          <Button
            variant="outlined"
            disabled={aProcessar}
            onClick={() => correr(() => endSessionAction(appointmentId))}
          >
            <Square className="size-4" aria-hidden />
            {t('end')}
          </Button>
        ) : null}
      </div>

      <div className="border-t border-outline-variant pt-4">
        <label htmlFor="notas" className="text-title-small text-on-surface">
          {t('notes')}
        </label>
        <p className="mt-1 text-body-small text-on-surface-variant">{t('notesHint')}</p>
        <textarea
          id="notas"
          rows={6}
          value={notas}
          onChange={(event) => {
            setNotas(event.target.value);
            setGuardadas(false);
          }}
          className="mt-3 w-full rounded-sm border border-outline bg-surface px-4 py-3 text-body-medium text-on-surface outline-none focus:border-primary"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            variant="tonal"
            disabled={aProcessar || notas.trim() === ''}
            onClick={() =>
              correr(async () => {
                const resultado = await saveNotesAction(appointmentId, notas);
                if (!resultado.error) setGuardadas(true);
                return resultado;
              })
            }
          >
            <NotebookPen className="size-4" aria-hidden />
            {t('saveNotes')}
          </Button>
          {guardadas ? (
            <span className="text-body-small text-primary" role="status">
              {t('notesSaved')}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
