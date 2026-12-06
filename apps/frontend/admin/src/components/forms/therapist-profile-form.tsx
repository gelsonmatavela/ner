'use client';

import { useActionState } from 'react';
import type { FormState } from '@/app/actions/revenue';
import { updateTherapistAction } from '@/app/actions/therapy';
import { CheckField, Field, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';
import type { Therapist } from '@/lib/types';

const INICIAL: FormState = {};

/**
 * Corrigir o perfil publico de quem ja atende.
 *
 * Sem o estado: aprovar e pausar sao accoes a parte, porque sao as unicas que
 * o proprio psicologo nao pode fazer a si mesmo. Misturadas aqui, o botao de
 * guardar passava a ter dois significados conforme quem carrega.
 *
 * O horario tambem nao esta aqui: e o psicologo que o gere na sua area, e e
 * so ele que sabe quando pode atender.
 */
export function TherapistProfileForm({ psicologo }: { psicologo: Therapist }) {
  const [state, formAction] = useActionState(updateTherapistAction, INICIAL);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />

      <input type="hidden" name="therapistId" value={psicologo.id} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome no site" htmlFor={`nome-${psicologo.id}`}>
          <TextField
            id={`nome-${psicologo.id}`}
            name="displayName"
            defaultValue={psicologo.displayName}
            maxLength={120}
          />
        </Field>

        <Field
          label="Preco da sessao"
          htmlFor={`preco-${psicologo.id}`}
          hint="Vazio ou zero = nao cobra."
          error={state.fields?.price}
        >
          <TextField
            id={`preco-${psicologo.id}`}
            name="price"
            inputMode="decimal"
            defaultValue={psicologo.priceCents === 0 ? '' : (psicologo.priceCents / 100).toFixed(2)}
            placeholder="Nao cobra"
            invalid={Boolean(state.fields?.price)}
          />
        </Field>

        <Field label="Frase de apresentacao" htmlFor={`frase-${psicologo.id}`}>
          <TextField
            id={`frase-${psicologo.id}`}
            name="headline"
            defaultValue={psicologo.headline ?? ''}
            maxLength={160}
          />
        </Field>

        <Field label="Duracao da sessao" htmlFor={`duracao-${psicologo.id}`} hint="Em minutos.">
          <TextField
            id={`duracao-${psicologo.id}`}
            name="sessionMinutes"
            type="number"
            min={15}
            max={180}
            step={5}
            defaultValue={psicologo.sessionMinutes}
          />
        </Field>
      </div>

      <Field
        label="Especialidades"
        htmlFor={`especialidades-${psicologo.id}`}
        hint="Separadas por virgulas."
      >
        <TextField
          id={`especialidades-${psicologo.id}`}
          name="specialties"
          defaultValue={psicologo.specialties.join(', ')}
        />
      </Field>

      <CheckField
        name="acceptsUrgent"
        label="Aceita urgencias"
        defaultChecked={psicologo.acceptsUrgent}
      />

      <div>
        <SubmitButton variant="tonal" pendingLabel="A guardar…">
          Guardar perfil
        </SubmitButton>
      </div>
    </form>
  );
}
