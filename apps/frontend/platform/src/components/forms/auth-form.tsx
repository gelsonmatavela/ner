'use client';

import { useActionState } from 'react';
import { AlertCircle } from 'lucide-react';
import { loginAction, registerAction, type AuthState } from '@/app/actions/auth';
import { Field, TextField } from '@/components/ui/field';
import { SubmitButton } from './submit-button';

/**
 * Entrar e criar conta.
 *
 * Um so componente para os dois ecras: os campos quase coincidem e separa-los
 * so duplicaria o tratamento de erros, que e a parte que mais interessa
 * acertar.
 *
 * `redirect` traz o caminho de volta. Quem carregou em "Comprar" sem sessao
 * volta exactamente ao artigo que estava a ver, em vez de aterrar na pagina
 * inicial e ter de o procurar outra vez.
 */
interface AuthFormProps {
  mode: 'login' | 'register';
  redirectTo: string;
  labels: {
    name: string;
    email: string;
    phone: string;
    phoneHint: string;
    password: string;
    passwordHint: string;
    submit: string;
    pending: string;
  };
}

const ESTADO_INICIAL: AuthState = {};

export function AuthForm({ mode, redirectTo, labels }: AuthFormProps) {
  const action = mode === 'login' ? loginAction : registerAction;
  const [state, formAction] = useActionState(action, ESTADO_INICIAL);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="redirect" value={redirectTo} />

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-sm bg-error-container p-4 text-on-error-container"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-body-medium">{state.error}</p>
        </div>
      ) : null}

      {mode === 'register' ? (
        <Field label={labels.name} htmlFor="name" required>
          <TextField
            id="name"
            name="name"
            autoComplete="name"
            required
            invalid={Boolean(state.fields?.['name'])}
          />
        </Field>
      ) : null}

      <Field
        label={labels.email}
        htmlFor="email"
        required
        {...(state.fields?.['email'] ? { error: state.fields['email'] } : {})}
      >
        <TextField
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          invalid={Boolean(state.fields?.['email'])}
        />
      </Field>

      {mode === 'register' ? (
        <Field
          label={labels.phone}
          htmlFor="phone"
          hint={labels.phoneHint}
          {...(state.fields?.['phone'] ? { error: state.fields['phone'] } : {})}
        >
          <TextField
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="84 123 4567"
            invalid={Boolean(state.fields?.['phone'])}
          />
        </Field>
      ) : null}

      <Field
        label={labels.password}
        htmlFor="password"
        required
        {...(mode === 'register' ? { hint: labels.passwordHint } : {})}
        {...(state.fields?.['password'] ? { error: state.fields['password'] } : {})}
      >
        <TextField
          id="password"
          name="password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
          minLength={mode === 'register' ? 8 : undefined}
          invalid={Boolean(state.fields?.['password'])}
        />
      </Field>

      <SubmitButton pendingLabel={labels.pending} className="mt-2 w-full">
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
