'use client';

import { useActionState } from 'react';
import { createCatalogItemAction, type FormState } from '@/app/actions/revenue';
import { CheckField, Field, SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';
import { SOURCE_LABELS } from '@/lib/labels';
import type { RevenueSource } from '@/lib/types';

const INICIAL: FormState = {};
const FONTES = Object.keys(SOURCE_LABELS) as RevenueSource[];

/**
 * Criar um artigo do catalogo.
 *
 * Stock e lotacao sao dois campos separados e nao um so, apesar de ambos
 * limitarem quantos saem: um livro que acaba volta a haver quando se
 * encomendam mais, uma sala com 200 lugares tem 200 para sempre. O backend
 * trata-os como coisas diferentes (`STOCK` e `SEATS`), e juntar os dois num
 * campo "quantidade" obrigava a adivinhar qual era qual.
 */
export function CatalogItemForm() {
  const [state, formAction] = useActionState(createCatalogItemAction, INICIAL);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo" htmlFor="source" required>
          <SelectField id="source" name="source" defaultValue="PRODUCT" required>
            {FONTES.map((fonte) => (
              <option key={fonte} value={fonte}>
                {SOURCE_LABELS[fonte]}
              </option>
            ))}
          </SelectField>
        </Field>

        <Field
          label="Preco"
          htmlFor="price"
          hint="Em meticais. Vazio ou zero = gratuito."
          error={state.fields?.price}
        >
          <TextField
            id="price"
            name="price"
            inputMode="decimal"
            placeholder="1.500,00"
            invalid={Boolean(state.fields?.price)}
          />
        </Field>

        <Field label="Nome" htmlFor="name" required error={state.fields?.name}>
          <TextField
            id="name"
            name="name"
            required
            maxLength={160}
            placeholder="Biblia de estudo"
            invalid={Boolean(state.fields?.name)}
          />
        </Field>

        <Field
          label="Endereco"
          htmlFor="slug"
          required
          hint="Como aparece no URL do site: letras minusculas, numeros e hifens."
          error={state.fields?.slug}
        >
          <TextField
            id="slug"
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="biblia-de-estudo"
            invalid={Boolean(state.fields?.slug)}
          />
        </Field>
      </div>

      <Field label="Resumo" htmlFor="summary" hint="Uma ou duas linhas, mostradas na listagem.">
        <TextAreaField id="summary" name="summary" rows={2} maxLength={400} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Stock"
          htmlFor="stock"
          hint="Unidades fisicas. Vazio = sem limite."
          error={state.fields?.stock}
        >
          <TextField id="stock" name="stock" type="number" min={0} step={1} />
        </Field>

        <Field
          label="Lotacao"
          htmlFor="capacity"
          hint="Lugares do evento ou vagas do curso. Vazio = sem limite."
          error={state.fields?.capacity}
        >
          <TextField id="capacity" name="capacity" type="number" min={1} step={1} />
        </Field>

        <Field label="Comeca" htmlFor="startsAt" hint="Hora da Beira (Africa/Maputo).">
          <TextField id="startsAt" name="startsAt" type="datetime-local" />
        </Field>

        <Field label="Acaba" htmlFor="endsAt">
          <TextField id="endsAt" name="endsAt" type="datetime-local" />
        </Field>
      </div>

      <CheckField
        name="requiresRegistration"
        label="Exige inscricao"
        hint="Quem leva tem de ter conta. Obrigatorio em cursos e bilhetes nominais."
      />

      <div>
        <SubmitButton pendingLabel="A criar…">Criar artigo</SubmitButton>
      </div>
    </form>
  );
}
