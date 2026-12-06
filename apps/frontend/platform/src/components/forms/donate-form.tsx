'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, HeartHandshake, Lock, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { donateAction, type CheckoutState } from '@/app/actions/checkout';
import { SubmitButton } from './submit-button';
import { ChoiceCard, Field, TextField } from '@/components/ui/field';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/**
 * Dizimo, oferta ou campanha.
 *
 * O aviso de identidade e a parte que importa acertar. As pessoas tem razoes
 * legitimas para dar sem ficar registado, e razoes legitimas para querer o
 * contrario (o comprovativo anual). O que nao pode acontecer e descobrirem
 * qual foi DEPOIS de pagar -- por isso o aviso esta antes do botao, escrito
 * sem rodeios, e nao numa nota de rodape.
 */
interface DonateFormProps {
  /** Nome de quem esta autenticado. Null quando nao ha sessao. */
  userName: string | null;
  /** Caminho de volta, para quem decidir entrar antes de contribuir. */
  returnTo: string;
}

const ESTADO_INICIAL: CheckoutState = {};

/** Valores que as pessoas escolhem mais vezes, em meticais. */
const VALORES_RAPIDOS = [100, 250, 500, 1000, 2500] as const;

const FINALIDADES = [
  { value: 'TITHE', key: 'tithe' },
  { value: 'OFFERING', key: 'offering' },
  { value: 'CAMPAIGN', key: 'campaign' },
] as const;

export function DonateForm({ userName, returnTo }: DonateFormProps) {
  const t = useTranslations('donate');
  const [state, formAction] = useActionState(donateAction, ESTADO_INICIAL);
  const [valor, setValor] = useState('');

  const autenticado = userName !== null;

  return (
    <div className="flex flex-col gap-6">
      {/* O aviso vem PRIMEIRO, antes de a pessoa escrever o valor. */}
      <div
        className={cn(
          'flex items-start gap-3 rounded-md p-4',
          autenticado
            ? 'bg-primary-container text-on-primary-container'
            : 'bg-surface-container-highest text-on-surface',
        )}
      >
        {autenticado ? (
          <UserCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
        ) : (
          <Lock className="mt-0.5 size-5 shrink-0" aria-hidden />
        )}
        <div className="min-w-0">
          <p className="text-label-large">
            {autenticado ? t('identity.identifiedTitle') : t('identity.anonymousTitle')}
          </p>
          <p className="mt-1 text-body-small">
            {autenticado ? t('identity.identifiedBody') : t('identity.anonymousBody')}
          </p>
          {autenticado ? (
            <p className="mt-2 text-body-small opacity-80">
              {t('identity.identifiedAs', { name: userName })}
            </p>
          ) : (
            <Link
              href={`/entrar?redirect=${encodeURIComponent(returnTo)}`}
              className="mt-2 inline-block text-label-large text-primary underline-offset-4 hover:underline"
            >
              {t('identity.anonymousAction')}
            </Link>
          )}
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-6">
        {state.error ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
          >
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="text-body-medium">{state.error}</p>
          </div>
        ) : null}

        <fieldset>
          <legend className="text-title-medium text-on-surface">{t('purpose')}</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {FINALIDADES.map(({ value, key }, indice) => (
              <ChoiceCard
                key={value}
                name="purpose"
                value={value}
                defaultChecked={indice === 0}
                icon={<HeartHandshake className="size-5" aria-hidden />}
                title={t(`purposes.${key}` as 'purposes.tithe')}
                description={t(`purposes.${key}Hint` as 'purposes.titheHint')}
              />
            ))}
          </div>
        </fieldset>

        <div>
          <Field
            label={t('amount')}
            htmlFor="amount"
            hint={t('amountHint')}
            required
            {...(state.fields?.['amount'] ? { error: state.fields['amount'] } : {})}
          >
            <TextField
              id="amount"
              name="amount"
              inputMode="decimal"
              placeholder={t('amountPlaceholder')}
              value={valor}
              onChange={(event) => setValor(event.target.value)}
              required
              invalid={Boolean(state.fields?.['amount'])}
            />
          </Field>

          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('quickAmounts')}>
            {VALORES_RAPIDOS.map((montante) => (
              <button
                key={montante}
                type="button"
                onClick={() => setValor(String(montante))}
                className={cn(
                  'state-layer h-8 rounded-full border px-4 text-label-medium transition-colors',
                  valor === String(montante)
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline text-on-surface-variant',
                )}
              >
                {montante.toLocaleString('pt-PT')} MT
              </button>
            ))}
          </div>
        </div>

        {/* Sem sessao, o nome e opcional e serve so para o recibo -- nao liga
            a contribuicao a ninguem na base de dados. */}
        {autenticado ? null : (
          <>
            <Field label={t('name')} htmlFor="name" hint={t('nameHint')}>
              <TextField id="name" name="name" autoComplete="name" />
            </Field>
            <Field label={t('phone')} htmlFor="phone">
              <TextField
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="84 123 4567"
              />
            </Field>
          </>
        )}

        <SubmitButton pendingLabel={t('continuing')} className="w-full">
          {t('continue')}
        </SubmitButton>
      </form>
    </div>
  );
}
