'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { setOnDutyAction } from '@/app/actions/therapist';
import { cn } from '@/lib/utils';

/**
 * O interruptor de "estou de servico".
 *
 * E o psicologo que o liga e desliga -- nao e um horario automatico. Um
 * voluntario pode ter a tarde livre na agenda e estar numa reuniao; so ele
 * sabe se pode mesmo atender uma urgencia nos proximos minutos.
 *
 * Enquanto esta ligado, o perfil aparece no site com o sinal verde e a pessoa
 * recebe urgencias. Por isso o estado tem de ser inequivoco a olhar: cor,
 * texto e posicao, nunca so a cor.
 */
export function DutyToggle({ therapistId, initial }: { therapistId: string; initial: boolean }) {
  const t = useTranslations('therapist.duty');
  const [onDuty, setOnDuty] = useState(initial);
  const [aPedir, iniciar] = useTransition();

  function alternar() {
    const proximo = !onDuty;
    // Optimista: o interruptor responde logo. Se o servidor recusar, volta
    // atras -- ficar meio segundo a pensar num botao destes parece avaria.
    setOnDuty(proximo);
    iniciar(async () => {
      const resultado = await setOnDutyAction(therapistId, proximo);
      if (resultado.error) setOnDuty(!proximo);
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-surface-container-low p-5">
      <div className="min-w-0">
        <p className="text-title-small text-on-surface">{t('title')}</p>
        <p className="mt-1 text-body-small text-on-surface-variant">
          {onDuty ? t('onBody') : t('offBody')}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={onDuty}
        onClick={alternar}
        disabled={aPedir}
        className={cn(
          'inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-label-large transition-colors disabled:opacity-60',
          onDuty
            ? 'bg-tertiary-container text-on-tertiary-container'
            : 'bg-surface-container-highest text-on-surface-variant',
        )}
      >
        <span
          className={cn('size-2.5 rounded-full', onDuty ? 'bg-tertiary' : 'bg-outline')}
          aria-hidden
        />
        {onDuty ? t('on') : t('off')}
      </button>
    </div>
  );
}
