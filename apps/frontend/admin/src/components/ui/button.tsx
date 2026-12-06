import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Botoes do Material Design 3, por ordem de enfase:
 *   filled   -> a accao principal do ecra
 *   tonal    -> accao importante mas nao final
 *   outlined -> alternativa a uma accao preenchida
 *   text     -> a menor enfase
 *   danger   -> fora da norma: accoes que mexem em dinheiro ja arrecadado
 *
 * Medidas da norma: altura 40dp, canto completo, rotulo em label-large e
 * camada de estado (8% no hover, 10% ao premir) em vez de mudar a cor.
 */
export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';

const base =
  'state-layer inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-6 ' +
  'text-label-large transition-shadow duration-200 disabled:pointer-events-none disabled:opacity-38';

const variants: Record<ButtonVariant, string> = {
  filled: 'bg-primary text-on-primary',
  tonal: 'bg-secondary-container text-on-secondary-container',
  outlined: 'border border-outline bg-transparent text-primary',
  text: 'bg-transparent px-3 text-primary',
  danger: 'bg-error-container text-on-error-container',
};

export function buttonStyles(variant: ButtonVariant = 'filled', className?: string): string {
  return cn(base, variants[variant], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'filled', className, children, ...props }: ButtonProps) {
  return (
    <button className={buttonStyles(variant, className)} {...props}>
      {children}
    </button>
  );
}

interface LinkButtonProps {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
}

export function LinkButton({
  href,
  variant = 'filled',
  className,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link href={href} className={buttonStyles(variant, className)} {...props}>
      {children}
    </Link>
  );
}
