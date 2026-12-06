'use client';

import { useActionState } from 'react';
import { createBeneficiaryAction, type FormState } from '@/app/actions/revenue';
import { Field, SelectField, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';
import { BENEFICIARY_KIND_LABELS } from '@/lib/labels';
import type { BeneficiaryKind } from '@/lib/types';

const INICIAL: FormState = {};
const TIPOS = Object.keys(BENEFICIARY_KIND_LABELS) as BeneficiaryKind[];

export function BeneficiaryForm() {
  const [state, formAction] = useActionState(createBeneficiaryAction, INICIAL);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Tipo" htmlFor="kind" required>
          <SelectField id="kind" name="kind" defaultValue="ARTIST" required>
            {TIPOS.map((tipo) => (
              <option key={tipo} value={tipo}>
                {BENEFICIARY_KIND_LABELS[tipo]}
              </option>
            ))}
          </SelectField>
        </Field>

        <Field label="Nome" htmlFor="name" required error={state.fields?.name}>
          <TextField
            id="name"
            name="name"
            required
            maxLength={120}
            placeholder="Coro Jovem"
            invalid={Boolean(state.fields?.name)}
          />
        </Field>

        <Field
          label="Numero para receber"
          htmlFor="payoutPhone"
          hint="M-Pesa ou e-Mola. Pode ficar vazio e indicar-se em cada liquidacao."
          error={state.fields?.payoutPhone}
        >
          <TextField
            id="payoutPhone"
            name="payoutPhone"
            inputMode="tel"
            placeholder="84 123 4567"
            invalid={Boolean(state.fields?.payoutPhone)}
          />
        </Field>
      </div>

      <div>
        <SubmitButton pendingLabel="A criar…">Criar beneficiario</SubmitButton>
      </div>
    </form>
  );
}
