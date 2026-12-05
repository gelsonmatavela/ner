import type { Route } from 'next';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/**
 * Botoes comuns do Material Design 3.
 *
 * As cinco variantes da norma, por ordem de enfase:
 *   filled   -> a accao principal do ecra
 *   tonal    -> accao importante mas nao final
 *   elevated -> quando o botao assenta sobre conteudo que rola
 *   outlined -> alternativa a uma accao preenchida
 *   text     -> a menor enfase, para accoes secundarias
 *
 * Medidas da norma: altura 40dp, canto completo, rotulo em label-large e
 * camada de estado (8% no hover, 10% no foco e ao premir) em vez de mudar a
 * cor de fundo.
 */
export type ButtonVariant =
  | 'filled'
  | 'tonal'
  | 'elevated'
  | 'outlined'
  | 'text'
  /**
   * Contornado que herda a cor do conteudo (currentColor). Usa-se dentro dos
   * blocos "container" -- hero, chamadas a accao -- onde a cor certa e o `on*`
   * do container e nao a primaria.
   */
  | 'outlinedCurrent';

const base =
  'state-layer inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-label-large transition-shadow duration-200 disabled:pointer-events-none disabled:opacity-38';

const variants: Record<ButtonVariant, string> = {
  filled: 'bg-primary text-on-primary',
  tonal: 'bg-secondary-container text-on-secondary-container',
  elevated: 'bg-surface-container-low text-primary shadow-level1 hover:shadow-level2',
  outlined: 'border border-outline bg-transparent text-primary',
  text: 'bg-transparent px-3 text-primary',
  outlinedCurrent: 'border border-current/40 bg-transparent text-current',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function buttonStyles(variant: ButtonVariant = 'filled', className?: string): string {
  return cn(base, variants[variant], className);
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
  /** true para tel:, mailto: e sites externos (renderiza <a> em vez do Link do i18n). */
  external?: boolean;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  'aria-label'?: string;
}

export function LinkButton({
  href,
  external,
  variant = 'filled',
  className,
  children,
  ...props
}: LinkButtonProps) {
  const classes = buttonStyles(variant, className);

  if (external) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href as Route} className={classes} {...props}>
      {children}
    </Link>
  );
}
