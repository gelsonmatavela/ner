import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SessionRoom } from '@/components/therapy/session-room';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** A sala, do lado de quem atende: leva os controlos e as notas. */
export default function TherapistSessionPage({
  params,
}: PageProps<'/[locale]/psicologo/sessao/[appointmentId]'>) {
  return (
    <Suspense fallback={<div className="h-[80vh] animate-pulse bg-surface-container" />}>
      <SessionRoom params={params} side="therapist" />
    </Suspense>
  );
}
