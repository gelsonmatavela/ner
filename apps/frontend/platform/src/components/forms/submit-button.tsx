'use client';

import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { buttonStyles, type ButtonVariant } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Botao de submissao que se desactiva enquanto a accao corre.
 *
 * Num formulario de pagamento isto nao e cosmetica: sem ele, carregar duas
 * vezes cria duas encomendas. A chave de idempotencia do NetShop protege a
 * COBRANCA, mas nao impede duas encomendas de nascerem.
 */
interface SubmitButtonProps {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  className?: string;
  disabled?: boolean;
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = 'filled',
  className,
  disabled,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={cn(buttonStyles(variant), className)}
      // Leitores de ecra anunciam a mudanca sem o foco saltar.
      aria-busy={pending}
    >
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {pendingLabel ?? 'A processar…'}
        </>
      ) : (
        children
      )}
    </button>
  );
}
