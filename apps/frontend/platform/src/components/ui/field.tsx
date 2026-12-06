import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Campos de formulario no estilo M3 (variante "outlined").
 *
 * O rotulo e sempre visivel, por cima do campo, em vez de flutuar de dentro
 * para fora. O rotulo flutuante do M3 e bonito mas desaparece assim que a
 * pessoa escreve -- e quem volta a um formulario a meio fica sem saber o que
 * estava a preencher. Num formulario de pagamento isso custa caro.
 */

interface FieldProps {
  label: string;
  htmlFor: string;
  /** Texto de ajuda, por baixo do campo. */
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, error, required, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-label-large text-on-surface">
        {label}
        {required ? <span className="text-error"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-erro`} className="text-body-small text-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-ajuda`} className="text-body-small text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const control =
  'h-14 w-full rounded-sm border bg-surface px-4 text-body-large text-on-surface ' +
  'placeholder:text-on-surface-variant/70 transition-colors ' +
  'focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ' +
  'disabled:opacity-38';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function TextField({ className, invalid, id, ...props }: TextFieldProps) {
  return (
    <input
      id={id}
      className={cn(control, invalid ? 'border-error' : 'border-outline', className)}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && id ? `${id}-erro` : undefined}
      {...props}
    />
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export function SelectField({ className, invalid, id, children, ...props }: SelectFieldProps) {
  return (
    <select
      id={id}
      className={cn(
        control,
        'cursor-pointer',
        invalid ? 'border-error' : 'border-outline',
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    >
      {children}
    </select>
  );
}

/**
 * Opcao escolhivel em forma de cartao -- metodo de pagamento, tipo de
 * contribuicao. Um radio nativo escondido por baixo: funciona com teclado,
 * com leitor de ecra e sem JavaScript.
 */
interface ChoiceCardProps {
  name: string;
  value: string;
  defaultChecked?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  title: string;
  description?: string;
}

export function ChoiceCard({
  name,
  value,
  defaultChecked,
  disabled,
  icon,
  title,
  description,
}: ChoiceCardProps) {
  const id = `${name}-${value}`;

  return (
    <div className="relative">
      <input
        type="radio"
        id={id}
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <label
        htmlFor={id}
        className={cn(
          'pointer-events-none flex items-start gap-3 rounded-md border border-outline-variant',
          'bg-surface p-4 transition-colors',
          'peer-checked:border-primary peer-checked:bg-primary-container/40',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-primary',
          'peer-disabled:opacity-38',
        )}
      >
        {icon ? <span className="mt-0.5 shrink-0 text-primary">{icon}</span> : null}
        <span className="min-w-0">
          <span className="block text-label-large text-on-surface">{title}</span>
          {description ? (
            <span className="mt-0.5 block text-body-small text-on-surface-variant">
              {description}
            </span>
          ) : null}
        </span>
      </label>
    </div>
  );
}
