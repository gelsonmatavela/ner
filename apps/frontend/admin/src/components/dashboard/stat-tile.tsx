import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Um numero com nome.
 *
 * Nao e um grafico de proposito: um valor unico nao tem nada para comparar, e
 * desenhar-lhe um arco ou um velocimetro so o torna mais lento de ler. O
 * numero ocupa a linha toda, o rotulo explica-o, e o rodape da-lhe a unica
 * comparacao que vale -- quantas encomendas, quanto falta liquidar.
 *
 * A cor fica no icone, nunca no numero: numeros coloridos em fila passam a
 * parecer estados ("o vermelho esta mal?") quando sao so quantias.
 */
interface StatTileProps {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  /** Destaque discreto para o numero principal do ecra. */
  emphasis?: boolean;
}

export function StatTile({ label, value, hint, icon: Icon, emphasis }: StatTileProps) {
  return (
    <div
      className={cn(
        'rounded-md border p-4',
        emphasis
          ? 'border-primary/30 bg-primary-container/30'
          : 'border-outline-variant bg-surface',
      )}
    >
      <div className="flex items-center gap-2">
        {Icon ? <Icon className="size-4 shrink-0 text-primary" aria-hidden /> : null}
        <p className="text-label-medium text-on-surface-variant">{label}</p>
      </div>

      <p className="mt-2 text-headline-small text-on-surface tabular-nums">{value}</p>

      {hint ? <p className="mt-1 text-body-small text-on-surface-variant">{hint}</p> : null}
    </div>
  );
}
