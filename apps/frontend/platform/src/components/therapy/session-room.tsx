import { ArrowLeft, Clock3 } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SessionControls } from './session-controls';
import { VideoRoom } from './video-room';
import { Card } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import { assertLocale } from '@/i18n/resolve-locale';
import { api, ApiError } from '@/lib/api';
import { CHURCH_SLUG } from '@/lib/catalog';
import { getCurrentUser } from '@/lib/session';
import type { Appointment } from '@/lib/types';

/**
 * A sala de uma consulta, usada pelos DOIS lados.
 *
 * O paciente e o psicologo veem o mesmo ecra; o que muda sao os controlos
 * (so o psicologo abre e fecha a sessao) e o caminho de volta.
 *
 * Quem decide se ha sala nao e esta pagina: e o backend. O `videoRoom` so vem
 * preenchido a partir de dez minutos antes da hora e ate a sessao acabar --
 * fora disso, aqui chega `null` e mostra-se a espera. Repetir essa regra no
 * frontend seria arriscar que as duas versoes divergissem.
 */
interface SessionRoomProps {
  params: Promise<{ locale: string; appointmentId: string }>;
  /** Muda os controlos e o caminho de volta. */
  side: 'therapist' | 'patient';
}

export async function SessionRoom({ params, side }: SessionRoomProps) {
  const { locale, appointmentId } = await params;
  setRequestLocale(assertLocale(locale));

  const t = await getTranslations('therapy.video');
  const user = await getCurrentUser();

  const voltar = side === 'therapist' ? '/psicologo' : '/conta';
  if (!user) redirect(`/entrar?redirect=${encodeURIComponent(`${voltar}`)}`);

  let marcacao: Appointment;
  try {
    marcacao = await api<Appointment>(`/v1/churches/${CHURCH_SLUG}/appointments/${appointmentId}`);
  } catch (error) {
    // 404 tanto para "nao existe" como para "nao e sua" -- e o backend que o
    // decide assim, para nao confirmar que alguem anda em consultas.
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }

  const nome = side === 'therapist' ? (marcacao.therapist?.displayName ?? user.name) : user.name;

  return (
    <section className="bg-surface-container-low py-8 lg:py-12">
      <div className="container-page">
        <div className="mx-auto w-full max-w-5xl">
          <Link
            href={voltar}
            className="inline-flex items-center gap-2 text-label-large text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t('back')}
          </Link>

          <h1 className="mt-4 text-headline-small text-on-surface">{t('title')}</h1>
          <p className="mt-1 text-body-medium text-on-surface-variant">
            {marcacao.reference}
            {marcacao.scheduledFor ? ` · ${formatar(marcacao.scheduledFor)}` : ''}
          </p>

          <div className="mt-6">
            {marcacao.videoRoom ? (
              <VideoRoom room={marcacao.videoRoom} displayName={nome} />
            ) : (
              <Card variant="outlined" className="p-10 text-center">
                <Clock3 className="mx-auto size-10 text-on-surface-variant" aria-hidden />
                <p className="mt-3 text-title-small text-on-surface">{t('notOpen')}</p>
                <p className="mt-2 text-body-medium text-on-surface-variant">{t('notOpenHint')}</p>
              </Card>
            )}
          </div>

          {side === 'therapist' ? (
            <div className="mt-6">
              <SessionControls appointmentId={marcacao.id} status={marcacao.status} />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function formatar(iso: string): string {
  return new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Maputo',
  }).format(new Date(iso));
}
