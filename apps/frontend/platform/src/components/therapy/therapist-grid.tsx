import { HeartHandshake } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { TherapistCard } from './therapist-card';
import { Card } from '@/components/ui/card';
import { Stagger, StaggerItem } from '@/components/ui/motion';
import { listTherapistsSafe } from '@/lib/therapy';

/**
 * A lista de quem atende.
 *
 * Usa `listTherapistsSafe`: com o backend em baixo a seccao fica vazia, mas a
 * pagina — que explica que a igreja tem acompanhamento psicologico e para onde
 * ligar numa emergencia — continua de pe. Quem chega aqui, chega por um
 * motivo; derrubar a pagina inteira por causa de uma lista seria o pior
 * momento possivel para o fazer.
 */
export async function TherapistGrid() {
  const psicologos = await listTherapistsSafe();
  const t = await getTranslations('therapy');

  if (psicologos.length === 0) {
    return (
      <Card variant="outlined" className="p-10 text-center">
        <HeartHandshake className="mx-auto size-12 text-on-surface-variant" aria-hidden />
        <p className="mt-4 text-body-large text-on-surface-variant">{t('empty')}</p>
        <p className="mt-2 text-body-medium text-on-surface-variant">{t('emptyHint')}</p>
      </Card>
    );
  }

  return (
    <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {psicologos.map((psicologo) => (
        <StaggerItem key={psicologo.id} className="min-w-0">
          <TherapistCard therapist={psicologo} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}

/** Esqueleto enquanto a lista carrega, para o layout nao saltar. */
export function TherapistGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 4 }, (_, indice) => (
        <div
          key={indice}
          className="h-96 animate-pulse rounded-md border border-outline-variant bg-surface-container"
        />
      ))}
    </div>
  );
}
