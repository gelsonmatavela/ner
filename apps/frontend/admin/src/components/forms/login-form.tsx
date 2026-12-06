'use client';

import { useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import { loginAction, type LoginState } from '@/app/actions/auth';
import { Field, TextField } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/states';
import { SubmitButton } from '@/components/ui/submit-button';

const INICIAL: LoginState = {};

export function LoginForm() {
  const [state, formAction] = useActionState(loginAction, INICIAL);
  const destino = useSearchParams().get('redirect') ?? '/';

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage error={state.error} />

      {/* Para onde voltar depois de entrar. Validado no servidor. */}
      <input type="hidden" name="redirect" value={destino} />

      <Field label="Email" htmlFor="email" required>
        <TextField
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          placeholder="tesouraria@ner.co.mz"
        />
      </Field>

      <Field label="Palavra-passe" htmlFor="password" required>
        <TextField
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>

      <SubmitButton className="mt-2 w-full" pendingLabel="A entrar…">
        Entrar
      </SubmitButton>
    </form>
  );
}
