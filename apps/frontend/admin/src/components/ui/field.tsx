import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';

/**
 * Campos de formulario no estilo M3 (variante "outlined").
 *
 * O rotulo e sempre visivel, por cima do campo, em vez de flutuar de dentro
 * para fora. O rotulo flutuante do M3 e bonito mas desaparece assim que a
 * pessoa escreve -- e quem volta a um formulario a meio fica sem saber o que
 * estava a preencher. Num formulario que move dinheiro isso custa caro.
 *
 * Altura 48dp e nao 56dp como na Platform: aqui preenchem-se formularios com
 * dez campos, e 56 obriga a rolar a meio de um registo.
 */

interface FieldProps {
  label: string;
  htmlFor: string;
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
  'w-full rounded-sm border bg-surface px-3 text-body-medium text-on-surface ' +
  'placeholder:text-on-surface-variant/70 transition-colors ' +
  'focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ' +
  'disabled:opacity-38';

const altura = 'h-12';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function TextField({ className, invalid, id, ...props }: TextFieldProps) {
  return (
    <input
      id={id}
      className={cn(control, altura, invalid ? 'border-error' : 'border-outline', className)}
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
        altura,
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

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function TextAreaField({ className, invalid, id, ...props }: TextAreaFieldProps) {
  return (
    <textarea
      id={id}
      className={cn(control, 'py-2.5', invalid ? 'border-error' : 'border-outline', className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

/** Caixa de verificacao com rotulo clicavel. */
interface CheckFieldProps {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
}

export function CheckField({ name, label, hint, defaultChecked }: CheckFieldProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--md-sys-color-primary)]"
      />
      <span className="min-w-0">
        <span className="block text-body-medium text-on-surface">{label}</span>
        {hint ? (
          <span className="mt-0.5 block text-body-small text-on-surface-variant">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}
