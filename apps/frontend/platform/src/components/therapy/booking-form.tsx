'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, CalendarClock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatMoney } from '@igreja/shared';
import { bookAppointmentAction, type BookingState } from '@/app/actions/therapy';
import { SubmitButton } from '@/components/forms/submit-button';
import { Field, TextField } from '@/components/ui/field';
import type { AvailabilityWindow } from '@/lib/types';

/**
 * Escolher o dia e a hora de uma conversa.
 *
 * O formulario NAO leva o preco -- manda o id do psicologo e a hora, e o valor
 * e o do perfil dele. O preco aparece aqui so para a pessoa saber ao que vai,
 * e e o backend que o cobra.
 *
 * As horas sao as da Beira, nao as do telemovel de quem marca. Alguem a marcar
 * de Lisboa escolheria uma hora errada se o campo seguisse o fuso local.
 */
interface BookingFormProps {
  therapistId: string;
  therapistName: string;
  priceCents: number;
  currency: string;
  sessionMinutes: number;
  availability: AvailabilityWindow[];
}

const ESTADO_INICIAL: BookingState = {};

const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'] as const;

export function BookingForm({
  therapistId,
  therapistName,
  priceCents,
  currency,
  sessionMinutes,
  availability,
}: BookingFormProps) {
  const t = useTranslations('therapy.booking');
  const [state, formAction] = useActionState(bookAppointmentAction, ESTADO_INICIAL);
  const [dia, setDia] = useState('');

  const gratuito = priceCents === 0;
  // Nao deixa escolher ontem. O backend volta a verificar de qualquer forma.
  const hoje = new Date().toISOString().slice(0, 10);

  const diaEscolhido = dia ? new Date(`${dia}T12:00:00`).getDay() : null;
  const janelasDoDia =
    diaEscolhido === null ? [] : availability.filter((j) => j.weekday === diaEscolhido);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="therapistId" value={therapistId} />

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-body-medium">{state.error}</p>
        </div>
      ) : null}

      <div className="rounded-md bg-surface-container-low p-5">
        <p className="text-label-large text-on-surface-variant">{t('with')}</p>
        <p className="mt-1 text-title-medium text-on-surface">{therapistName}</p>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-title-large text-primary">
            {gratuito ? t('free') : formatMoney(priceCents, { currency })}
          </span>
          <span className="text-body-small text-on-surface-variant">
            {t('duration', { minutes: sessionMinutes })}
          </span>
        </p>
        {gratuito ? (
          <p className="mt-2 text-body-small text-on-surface-variant">{t('freeNote')}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('day')}
          htmlFor="date"
          required
          {...(state.fields?.['date'] ? { error: state.fields['date'] } : {})}
        >
          <TextField
            id="date"
            name="date"
            type="date"
            min={hoje}
            value={dia}
            onChange={(event) => setDia(event.target.value)}
            required
          />
        </Field>

        <Field
          label={t('time')}
          htmlFor="time"
          hint={t('timezone')}
          required
          {...(state.fields?.['time'] ? { error: state.fields['time'] } : {})}
        >
          <TextField id="time" name="time" type="time" required />
        </Field>
      </div>

      {/* O horario do psicologo, para o dia escolhido. Nao trava a escolha --
          o backend e que recusa um choque de agenda -- mas poupa a tentativa. */}
      {dia ? (
        <p className="flex items-start gap-3 rounded-sm bg-surface-container px-4 py-3 text-body-small text-on-surface-variant">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {janelasDoDia.length > 0
            ? t('windows', {
                day: DIAS[diaEscolhido ?? 0] ?? '',
                windows: janelasDoDia
                  .map((j) => `${hhmm(j.startMinute)}–${hhmm(j.endMinute)}`)
                  .join(', '),
              })
            : t('noWindows', { day: DIAS[diaEscolhido ?? 0] ?? '' })}
        </p>
      ) : null}

      <Field label={t('reason')} htmlFor="reason" hint={t('reasonHint')}>
        <textarea
          id="reason"
          name="reason"
          rows={5}
          maxLength={4000}
          className="w-full rounded-sm border border-outline bg-surface px-4 py-3 text-body-large text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </Field>

      <SubmitButton pendingLabel={t('submitting')} className="w-full">
        {gratuito ? t('submitFree') : t('submitPaid')}
      </SubmitButton>
    </form>
  );
}

function hhmm(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return `${String(horas).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
}
