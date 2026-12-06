'use client';

import { useActionState } from 'react';
import { formatMoney } from '@igreja/shared';
import { createPayoutAction, type FormState } from '@/app/actions/revenue';
import { Field, SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';

const INICIAL: FormState = {};

export interface PayoutOption {
  id: string;
  name: string;
  balanceCents: number;
  payoutPhone: string | null;
}

/**
 * Enviar dinheiro a um beneficiario.
 *
 * O saldo de cada um aparece dentro da propria opcao ("Coro Jovem — 3.200,00
 * MT"): quem liquida escolhe a quem pagar a olhar para quanto lhe deve, sem
 * ter de voltar atras a tabela de saldos.
 *
 * O campo do valor fica VAZIO por omissao, e vazio quer dizer "o saldo todo".
 * Pre-preencher com o saldo parecia mais prestavel mas convidava a editar o
 * numero a mao -- e um valor escrito a mao contra um saldo que mudou entre o
 * render e o clique e precisamente a conta que nao bate.
 */
export function PayoutForm({
  opcoes,
  preSeleccionado,
}: {
  opcoes: PayoutOption[];
  preSeleccionado?: string;
}) {
  const [state, formAction] = useActionState(createPayoutAction, INICIAL);

  if (opcoes.length === 0) {
    return (
      <p className="text-body-medium text-on-surface-variant">
        Nenhum beneficiario tem saldo por liquidar neste momento.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="A quem" htmlFor="beneficiaryId" required>
          <SelectField
            id="beneficiaryId"
            name="beneficiaryId"
            required
            defaultValue={preSeleccionado ?? ''}
          >
            <option value="" disabled>
              Escolher…
            </option>
            {opcoes.map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.name} — {formatMoney(opcao.balanceCents)}
              </option>
            ))}
          </SelectField>
        </Field>

        <Field
          label="Valor"
          htmlFor="amount"
          hint="Vazio liquida o saldo todo."
          error={state.fields?.amount}
        >
          <TextField
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="Saldo todo"
            invalid={Boolean(state.fields?.amount)}
          />
        </Field>

        <Field label="Metodo" htmlFor="method" required>
          <SelectField id="method" name="method" defaultValue="MPESA" required>
            <option value="MPESA">M-Pesa</option>
            <option value="EMOLA">e-Mola</option>
          </SelectField>
        </Field>

        <Field
          label="Numero de destino"
          htmlFor="destination"
          hint="Vazio usa o numero guardado no beneficiario."
          error={state.fields?.destination}
        >
          <TextField
            id="destination"
            name="destination"
            inputMode="tel"
            placeholder="84 123 4567"
            invalid={Boolean(state.fields?.destination)}
          />
        </Field>
      </div>

      <Field label="Nota" htmlFor="note" hint="Opcional. Fica no registo da liquidacao.">
        <TextAreaField id="note" name="note" rows={2} maxLength={240} />
      </Field>

      <div>
        <SubmitButton
          pendingLabel="A enviar…"
          confirm="Isto envia dinheiro real pela gateway e nao se desfaz. Continuar?"
        >
          Liquidar
        </SubmitButton>
      </div>
    </form>
  );
}
