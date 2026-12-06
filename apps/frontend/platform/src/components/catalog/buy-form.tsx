'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buyItemAction, type CheckoutState } from '@/app/actions/checkout';
import { SubmitButton } from '@/components/forms/submit-button';
import { IconButton } from '@/components/ui/icon-button';
import type { Availability } from '@/lib/types';

/**
 * Comprar ou inscrever-se.
 *
 * O formulario NAO leva o preco. Manda o id do artigo e a quantidade; o valor
 * e sempre o que o backend tem no catalogo. Um campo de preco escondido num
 * formulario e um campo editavel por quem quiser.
 *
 * A quantidade e limitada pelo que o backend disse estar disponivel, mas o
 * backend volta a verificar: entre carregar a pagina e carregar no botao
 * podem ter saido os ultimos lugares.
 */
interface BuyFormProps {
  catalogItemId: string;
  slug: string;
  availability: Availability;
  /** Caminho para onde voltar depois de entrar, quando nao ha sessao. */
  returnTo: string;
  label: string;
  isFree: boolean;
}

const ESTADO_INICIAL: CheckoutState = {};

export function BuyForm({
  catalogItemId,
  slug,
  availability,
  returnTo,
  label,
  isFree,
}: BuyFormProps) {
  const t = useTranslations('catalog');
  const [state, formAction] = useActionState(buyItemAction, ESTADO_INICIAL);
  const [quantidade, setQuantidade] = useState(1);

  const maximo = Math.max(1, availability.maxPerOrder);
  const podeMais = quantidade < maximo;
  const podeMenos = quantidade > 1;

  if (availability.soldOut) return null;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="catalogItemId" value={catalogItemId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="returnTo" value={returnTo} />

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-body-medium">{state.error}</p>
        </div>
      ) : null}

      {/* Um so exemplar nao precisa de selector: o "1" fixo e mais claro. */}
      {maximo > 1 ? (
        <div className="flex items-center gap-4">
          <span id="rotulo-quantidade" className="text-label-large text-on-surface">
            {t('quantity')}
          </span>
          <div className="flex items-center gap-1 rounded-full border border-outline">
            <IconButton
              type="button"
              aria-label={t('quantityDecrease')}
              onClick={() => setQuantidade((n) => Math.max(1, n - 1))}
              disabled={!podeMenos}
            >
              <Minus className="size-4" aria-hidden />
            </IconButton>
            <input
              type="number"
              name="quantity"
              value={quantidade}
              min={1}
              max={maximo}
              readOnly
              aria-labelledby="rotulo-quantidade"
              className="w-10 border-0 bg-transparent text-center text-body-large text-on-surface focus:outline-none"
            />
            <IconButton
              type="button"
              aria-label={t('quantityIncrease')}
              onClick={() => setQuantidade((n) => Math.min(maximo, n + 1))}
              disabled={!podeMais}
            >
              <Plus className="size-4" aria-hidden />
            </IconButton>
          </div>
        </div>
      ) : (
        <input type="hidden" name="quantity" value={1} />
      )}

      <SubmitButton pendingLabel={t('buying')} className="w-full sm:w-auto sm:min-w-56">
        {label}
      </SubmitButton>

      {isFree ? null : <p className="text-body-small text-on-surface-variant">{t('loginNote')}</p>}
    </form>
  );
}
