'use client';

import { useActionState } from 'react';
import type { FormState } from '@/app/actions/revenue';
import { createTherapistAction } from '@/app/actions/therapy';
import { CheckField, Field, TextAreaField, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';

const INICIAL: FormState = {};

/**
 * Registar um psicologo voluntario.
 *
 * O perfil nasce POR APROVAR e so aparece no site depois de alguem o activar.
 * E de proposito: o que esta neste formulario -- nome, credencial,
 * especialidades -- e escrito por quem regista, nao verificado por ninguem, e
 * aparecer no site e passar a receber pessoas em crise.
 */
export function TherapistForm() {
  const [state, formAction] = useActionState(createTherapistAction, INICIAL);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Identificador da conta"
          htmlFor="userId"
          required
          hint="O id da conta desta pessoa. A API ainda nao tem pesquisa de utilizadores, por isso sai da base de dados."
          error={state.fields?.userId}
        >
          <TextField
            id="userId"
            name="userId"
            required
            placeholder="clz8s6k1h0000qwer1234abcd"
            invalid={Boolean(state.fields?.userId)}
          />
        </Field>

        <Field
          label="Nome no site"
          htmlFor="displayName"
          required
          error={state.fields?.displayName}
        >
          <TextField
            id="displayName"
            name="displayName"
            required
            maxLength={120}
            placeholder="Dra. Helena Mondlane"
            invalid={Boolean(state.fields?.displayName)}
          />
        </Field>
      </div>

      <Field
        label="Frase de apresentacao"
        htmlFor="headline"
        hint="Uma linha, mostrada por baixo do nome."
      >
        <TextField id="headline" name="headline" maxLength={160} />
      </Field>

      <Field label="Apresentacao" htmlFor="bio" hint="Texto do perfil publico.">
        <TextAreaField id="bio" name="bio" rows={3} maxLength={4000} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Especialidades"
          htmlFor="specialties"
          hint="Separadas por virgulas: luto, ansiedade, casais."
        >
          <TextField id="specialties" name="specialties" placeholder="luto, ansiedade" />
        </Field>

        <Field label="Idiomas" htmlFor="languages" hint="Separados por virgulas. Vazio = pt.">
          <TextField id="languages" name="languages" placeholder="pt, en" />
        </Field>

        <Field label="Credencial" htmlFor="licenseRef" hint="Numero da ordem, se tiver.">
          <TextField id="licenseRef" name="licenseRef" maxLength={60} />
        </Field>

        <Field label="Duracao da sessao" htmlFor="sessionMinutes" hint="Em minutos.">
          <TextField
            id="sessionMinutes"
            name="sessionMinutes"
            type="number"
            min={15}
            max={180}
            step={5}
            defaultValue={50}
          />
        </Field>
      </div>

      <Field
        label="Preco da sessao"
        htmlFor="price"
        hint="Em meticais. Vazio ou zero = voluntario que nao cobra. Uma urgencia nunca cobra, mesmo com preco definido."
        error={state.fields?.price}
      >
        <TextField
          id="price"
          name="price"
          inputMode="decimal"
          placeholder="Nao cobra"
          invalid={Boolean(state.fields?.price)}
        />
      </Field>

      <CheckField
        name="acceptsUrgent"
        label="Aceita urgencias"
        hint="Passa a aparecer na fila de quem pede ajuda imediata, quando estiver de servico."
      />

      <div>
        <SubmitButton pendingLabel="A registar…">Registar voluntario</SubmitButton>
      </div>
    </form>
  );
}
