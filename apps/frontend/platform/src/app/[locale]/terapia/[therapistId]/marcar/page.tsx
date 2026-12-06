import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { notFound, redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BookingForm } from '@/components/therapy/booking-form';
import { CrisisNotice } from '@/components/therapy/crisis-notice';
import { Link } from '@/i18n/navigation';
import { assertLocale } from '@/i18n/resolve-locale';
import { getCurrentUser } from '@/lib/session';
import { getTherapist } from '@/lib/therapy';

export const metadata: Metadata = {
  // Nao indexar: e um formulario de marcacao, nao conteudo.
  robots: { index: false, follow: false },
};

export default function BookPage({ params }: PageProps<'/[locale]/terapia/[therapistId]/marcar'>) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <BookingContent params={params} />
    </Suspense>
  );
}

async function BookingContent({
  params,
}: {
  params: PageProps<'/[locale]/terapia/[therapistId]/marcar'>['params'];
}) {
  const { locale, therapistId } = await params;
  setRequestLocale(assertLocale(locale));

  const [t, psicologo, user] = await Promise.all([
    getTranslations('therapy'),
    getTherapist(therapistId),
    getCurrentUser(),
  ]);

  if (!psicologo) notFound();

  // Exige conta. O backend recusa na mesma, mas verificar aqui deixa mandar a
  // pessoa para o ecra de entrada com o caminho de volta, em vez de lhe
  // mostrar um erro depois de ela ter escolhido o dia e escrito o motivo.
  if (!user) {
    redirect(`/entrar?redirect=${encodeURIComponent(`/terapia/${psicologo.id}/marcar`)}`);
  }

  return (
    <section className="bg-surface-container-low py-12 lg:py-20">
      <div className="container-page">
        <div className="mx-auto w-full max-w-2xl">
          <Link
            href={`/terapia/${psicologo.id}`}
            className="inline-flex items-center gap-2 text-label-large text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {psicologo.displayName}
          </Link>

          <h1 className="mt-6 text-headline-medium text-on-surface">{t('booking.title')}</h1>
          <p className="mt-2 text-body-large text-on-surface-variant">{t('booking.description')}</p>

          <div className="mt-8 rounded-lg bg-surface p-6 shadow-level1 sm:p-8">
            <BookingForm
              therapistId={psicologo.id}
              therapistName={psicologo.displayName}
              priceCents={psicologo.priceCents}
              currency={psicologo.currency}
              sessionMinutes={psicologo.sessionMinutes}
              availability={psicologo.availability}
            />
          </div>

          <div className="mt-8">
            <CrisisNotice compact />
          </div>
        </div>
      </div>
    </section>
  );
}

function BookingSkeleton() {
  return (
    <section className="bg-surface-container-low py-12 lg:py-20" aria-hidden>
      <div className="container-page">
        <div className="mx-auto w-full max-w-2xl">
          <div className="h-5 w-40 animate-pulse rounded-full bg-surface-container-highest" />
          <div className="mt-6 h-9 w-64 animate-pulse rounded-sm bg-surface-container-highest" />
          <div className="mt-8 h-[32rem] animate-pulse rounded-lg bg-surface" />
        </div>
      </div>
    </section>
  );
}
