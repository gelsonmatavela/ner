import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Os tres estados que uma lista pode ter alem de "tem dados": vazia, filtrada
 * sem resultados, ou avariada. Sao ecras diferentes de proposito -- "ainda nao
 * ha encomendas" e "o backend nao respondeu" levam a pessoa a fazer coisas
 * opostas, e um unico "sem dados" para os dois manda-a esperar por algo que
 * nunca vem.
 */

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon: Icon = Inbox, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Icon className="size-8 text-on-surface-variant" aria-hidden />
      <div>
        <p className="text-title-small text-on-surface">{title}</p>
        {description ? (
          <p className="mt-1 max-w-md text-body-small text-on-surface-variant">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/**
 * Uma seccao que nao carregou.
 *
 * Mostra a mensagem que o backend devolveu, nao uma inventada: "saldo
 * insuficiente" ou "a gateway nao respondeu" dizem a quem esta a trabalhar o
 * que fazer a seguir; "ocorreu um erro" nao diz nada a ninguem.
 */
export function ErrorState({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex items-start gap-3 px-4 py-6 sm:px-5">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-error" aria-hidden />
      <div className="min-w-0">
        <p className="text-title-small text-on-surface">{title}</p>
        <p className="mt-1 text-body-small text-on-surface-variant">{message}</p>
      </div>
    </div>
  );
}

/** Resultado de uma Server Action, por cima do formulario que a disparou. */
export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (!error && !success) return null;

  return (
    <p
      role={error ? 'alert' : 'status'}
      className={
        error
          ? 'rounded-sm bg-error-container px-3 py-2 text-body-small text-on-error-container'
          : 'rounded-sm bg-primary-container px-3 py-2 text-body-small text-on-primary-container'
      }
    >
      {error ?? success}
    </p>
  );
}
