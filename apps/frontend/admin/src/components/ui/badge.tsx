import { cn } from '@/lib/utils';
import type { Tone } from '@/lib/labels';

/**
 * Pastilha de estado.
 *
 * O ROTULO E OBRIGATORIO e a cor e secundaria -- nunca ha so um ponto
 * colorido. Cerca de 8% dos homens nao distingue o verde do vermelho, e um
 * tesoureiro daltonico tem de poder ler uma tabela de pagamentos tao depressa
 * como os outros. A cor acelera quem a ve; o texto e que informa.
 */
interface BadgeProps {
  label: string;
  tone?: Tone;
  className?: string;
}

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-container-high text-on-surface-variant',
  positive: 'bg-primary-container text-on-primary-container',
  negative: 'bg-error-container text-on-error-container',
};

export function Badge({ label, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit shrink-0 items-center rounded-xs px-2 text-label-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}
