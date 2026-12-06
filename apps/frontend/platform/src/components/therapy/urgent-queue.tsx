'use client';

import { useState, useTransition } from 'react';
import { AlertCircle, Clock3, Inbox } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { acceptUrgentAction } from '@/app/actions/therapist';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { UrgentQueueItem } from '@/lib/types';

/**
 * A fila de quem pediu ajuda urgente e ainda nao foi atendido.
 *
 * Mostra o primeiro nome e ha quanto tempo a pessoa espera -- e mais nada. O
 * que ela escreveu so e lido por quem assumir o caso, e e o backend que o
 * garante: este ecra nem recebe o texto.
 *
 * O tempo de espera e o unico sinal de triagem, e por isso esta em destaque.
 */
export function UrgentQueue({ items }: { items: UrgentQueueItem[] }) {
  const t = useTranslations('therapist.queue');
  const [erro, setErro] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <Card variant="outlined" className="p-8 text-center">
        <Inbox className="mx-auto size-10 text-on-surface-variant" aria-hidden />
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

      {items.map((pedido) => (
        <PedidoUrgente key={pedido.id} pedido={pedido} onError={setErro} />
      ))}
    </div>
  );
}

function PedidoUrgente({
  pedido,
  onError,
}: {
  pedido: UrgentQueueItem;
  onError: (mensagem: string) => void;
}) {
  const t = useTranslations('therapist.queue');
  const [aAceitar, iniciar] = useTransition();

  // Uma hora a espera ja nao e "ha pouco". A cor muda para o distinguir de
  // relance, mas o numero de minutos esta sempre la escrito.
  const muitoTempo = pedido.waitingMinutes >= 30;

  return (
    <Card variant="outlined" className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <p className="text-title-small text-on-surface">{pedido.patientFirstName}</p>
        <p
          className={`mt-1 inline-flex items-center gap-1.5 text-body-small ${
            muitoTempo ? 'text-error' : 'text-on-surface-variant'
          }`}
        >
          <Clock3 className="size-4" aria-hidden />
          {t('waiting', { minutes: pedido.waitingMinutes })}
        </p>
        <p className="mt-1 text-body-small text-on-surface-variant">{pedido.reference}</p>
      </div>

      <Button
        variant="filled"
        disabled={aAceitar}
        onClick={() =>
          iniciar(async () => {
            const resultado = await acceptUrgentAction(pedido.id);
            // Dois voluntarios podem carregar ao mesmo tempo. Quem ficar em
            // segundo le aqui que o caso ja tem quem o atenda.
            if (resultado.error) onError(resultado.error);
          })
        }
      >
        {aAceitar ? t('accepting') : t('accept')}
      </Button>
    </Card>
  );
}
