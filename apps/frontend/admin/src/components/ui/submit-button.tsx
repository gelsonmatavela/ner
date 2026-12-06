'use client';

import { Loader2 } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { buttonStyles, type ButtonVariant } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Botao de submissao que se desactiva enquanto a accao corre.
 *
 * Num painel isto nao e cosmetica: sem ele, carregar duas vezes em "liquidar"
 * cria duas liquidacoes, e a segunda sai mesmo que a primeira ainda nao tenha
 * respondido. O backend valida o saldo, mas valida-o duas vezes contra o
 * mesmo saldo antigo.
 */
interface SubmitButtonProps {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  className?: string;
  disabled?: boolean;
  /**
   * Pergunta de confirmacao antes de submeter. Para accoes que nao se
   * desfazem -- liquidar um saldo, confirmar um pagamento a mao.
   */
  confirm?: string;
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = 'filled',
  className,
  disabled,
  confirm,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={cn(buttonStyles(variant), className)}
      onClick={
        confirm ? (evento) => void (window.confirm(confirm) || evento.preventDefault()) : undefined
      }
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
