import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BadgeCheck, CalendarClock, Hourglass } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { formatMoney } from '@igreja/shared';
import { AgendaList } from '@/components/therapy/agenda-list';
import { DutyToggle } from '@/components/therapy/duty-toggle';
import { UrgentQueue } from '@/components/therapy/urgent-queue';
import { Card } from '@/components/ui/card';
import { SectionHeading } from '@/components/ui/section-heading';
import { assertLocale } from '@/i18n/resolve-locale';
import { getCurrentUser } from '@/lib/session';
import { getMyTherapistProfile, listAgenda, listUrgentQueue } from '@/lib/therapy';

export const metadata: Metadata = {
  // Area de trabalho, nao conteudo. E leva nomes de pacientes.
  robots: { index: false, follow: false },
};

/**
 * A area de quem atende.
 *
 * Entra-se pelo mesmo login do resto do site -- nao ha segunda plataforma nem
 * segunda palavra-passe. Quem tem papel de psicologo e mandado para aqui
 * assim que entra (ver `loginAction`); os outros nunca veem esta pagina.
 */
export default function TherapistAreaPage({ params }: PageProps<'/[locale]/psicologo'>) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <TherapistArea params={params} />
    </Suspense>
  );
}

async function TherapistArea({ params }: { params: PageProps<'/[locale]/psicologo'>['params'] }) {
  const { locale } = await params;
  setRequestLocale(assertLocale(locale));

  const t = await getTranslations('therapist');
  const user = await getCurrentUser();

  if (!user) redirect(`/entrar?redirect=${encodeURIComponent('/psicologo')}`);

  const perfil = await getMyTherapistProfile();

  // Nao e psicologo: nao ha area nenhuma para mostrar. Vai para a sua conta
  // em vez de levar com um 403 que nao lhe diz nada.
  if (!perfil) redirect('/conta');

  // Aprovado e que nao. Um voluntario a espera tem de ver o seu estado -- e
  // nao uma area vazia que parece avariada.
  if (perfil.status !== 'ACTIVE') {
    return (
      <Shell title={t('title')} subtitle={perfil.displayName}>
        <Card variant="outlined" className="p-8 text-center">
          <Hourglass className="mx-auto size-10 text-on-surface-variant" aria-hidden />
          <p className="mt-3 text-title-small text-on-surface">
            {t(`pending.${perfil.status}` as 'pending.PENDING')}
          </p>
          <p className="mt-2 text-body-medium text-on-surface-variant">{t('pending.hint')}</p>
        </Card>
      </Shell>
    );
  }

  // A fila so faz sentido a quem aceita urgencias.
  const [agenda, fila] = await Promise.all([
    listAgenda(),
    perfil.acceptsUrgent ? listUrgentQueue() : Promise.resolve([]),
  ]);

  return (
    <Shell title={t('title')} subtitle={perfil.displayName}>
      <div className="flex flex-col gap-10">
        <section className="flex flex-col gap-4">
          {perfil.acceptsUrgent ? (
            <DutyToggle therapistId={perfil.id} initial={perfil.onDuty} />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <Indicador
              icon={CalendarClock}
              label={t('stats.open')}
              value={String(
                agenda.filter((m) => ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'].includes(m.status))
                  .length,
              )}
            />
            <Indicador icon={Hourglass} label={t('stats.waiting')} value={String(fila.length)} />
            <Indicador
              icon={BadgeCheck}
              label={t('stats.price')}
              value={
                perfil.priceCents === 0
                  ? t('stats.free')
                  : formatMoney(perfil.priceCents, { currency: perfil.currency })
              }
            />
          </div>
        </section>

        {perfil.acceptsUrgent ? (
          <section>
            <SectionHeading title={t('queue.title')} description={t('queue.description')} />
            <div className="mt-6">
              <UrgentQueue items={fila} />
            </div>
          </section>
        ) : null}

        <section>
          <SectionHeading title={t('agenda.title')} description={t('agenda.description')} />
          <div className="mt-6">
            <AgendaList items={agenda} />
          </div>
        </section>
      </div>
    </Shell>
  );
}

function Shell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-surface-container-low py-12 lg:py-16">
      <div className="container-page">
        <div className="mx-auto w-full max-w-4xl">
          <p className="text-label-large text-on-surface-variant">{subtitle}</p>
          <h1 className="mt-1 text-headline-medium text-on-surface">{title}</h1>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Indicador({
  icon: Icone,
  label,
  value,
}: {
  icon: typeof CalendarClock;
  label: string;
  value: string;
}) {
  return (
    <Card variant="filled" className="p-5">
      <span className="inline-flex size-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
        <Icone className="size-4" aria-hidden />
      </span>
      <p className="mt-3 text-title-large text-on-surface">{value}</p>
      <p className="text-body-small text-on-surface-variant">{label}</p>
    </Card>
  );
}

function AreaSkeleton() {
  return (
    <section className="bg-surface-container-low py-12 lg:py-16" aria-hidden>
      <div className="container-page">
        <div className="mx-auto w-full max-w-4xl">
          <div className="h-5 w-40 animate-pulse rounded-full bg-surface-container-highest" />
          <div className="mt-2 h-9 w-64 animate-pulse rounded-sm bg-surface-container-highest" />
          <div className="mt-8 h-24 animate-pulse rounded-md bg-surface-container" />
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-md bg-surface-container" />
            ))}
          </div>
          <div className="mt-10 h-64 animate-pulse rounded-md bg-surface-container" />
        </div>
      </div>
    </section>
  );
}
