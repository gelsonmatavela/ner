import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  TherapistDetailLoader,
  TherapistDetailSkeleton,
} from '@/components/therapy/therapist-detail-loader';

export const metadata: Metadata = {
  // Nao indexar perfis individuais: a lista basta para quem procura, e um
  // voluntario da igreja nao tem de aparecer no Google por nome ao lado da
  // palavra "psicologo".
  robots: { index: false, follow: true },
};

/**
 * A casca e estatica; o miolo espera pela API dentro do `<Suspense>`.
 *
 * O `onDuty` de um psicologo muda ao minuto, por isso esta pagina nao pode ser
 * gerada no build -- mostraria quem estava de servico no dia da publicacao.
 */
export default function TherapistPage({ params }: PageProps<'/[locale]/terapia/[therapistId]'>) {
  return (
    <Suspense fallback={<TherapistDetailSkeleton />}>
      <TherapistDetailLoader params={params} />
    </Suspense>
  );
}
