'use client';

import { useActionState } from 'react';
import { confirmPaymentAction, type FormState } from '@/app/actions/revenue';
import { Field, TextAreaField, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';

const INICIAL: FormState = {};

/**
 * Confirmar um pagamento a mao.
 *
 * Leva confirmacao antes de submeter porque isto credita a razao: a receita
 * passa a contar, as divisoes por beneficiario sao lancadas e o saldo de
 * alguem sobe. Nao ha no backend uma rota para desfazer.
 */
export function ConfirmPaymentForm({ orderId }: { orderId: string }) {
  const [state, formAction] = useActionState(confirmPaymentAction, INICIAL);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />

      <input type="hidden" name="orderId" value={orderId} />

      <Field
        label="Referencia do pagamento"
        htmlFor="providerRef"
        required
        hint="O codigo da confirmacao M-Pesa ou o numero do comprovativo. E ele que impede a mesma entrada de ser creditada duas vezes."
        error={state.fields?.providerRef}
      >
        <TextField
          id="providerRef"
          name="providerRef"
          required
          minLength={3}
          placeholder="CH3K9L2MN1"
          invalid={Boolean(state.fields?.providerRef)}
        />
      </Field>

      <Field label="Nota" htmlFor="note" hint="Opcional. Fica no registo.">
        <TextAreaField id="note" name="note" rows={2} maxLength={240} />
      </Field>

      <SubmitButton
        pendingLabel="A confirmar…"
        confirm="Confirmar este pagamento credita a receita e nao se desfaz. Continuar?"
      >
        Confirmar pagamento
      </SubmitButton>
    </form>
  );
}
