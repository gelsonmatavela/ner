import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SessionRoom } from '@/components/therapy/session-room';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** A mesma sala, do lado de quem e atendido: sem controlos nem notas. */
export default function PatientSessionPage({
  params,
}: PageProps<'/[locale]/conta/sessao/[appointmentId]'>) {
  return (
    <Suspense fallback={<div className="h-[80vh] animate-pulse bg-surface-container" />}>
      <SessionRoom params={params} side="patient" />
    </Suspense>
  );
}
