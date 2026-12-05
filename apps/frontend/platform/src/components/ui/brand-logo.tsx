import { Church } from 'lucide-react';
import { church } from '@/config/church';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  /** Sobre superficies escuras (rodape): troca os papeis de cor. */
  inverted?: boolean;
  className?: string;
}

/**
 * Marca da igreja.
 *
 * Enquanto nao houver um logotipo em /public, a marca e um simbolo dentro de um
 * container M3 mais o nome. Substituir o <span> do simbolo por um <Image>
 * quando o ficheiro existir.
 */
export function BrandLogo({ inverted = false, className }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <span
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-md',
          inverted
            ? 'bg-inverse-primary text-on-primary-container'
            : 'bg-primary-container text-on-primary-container',
        )}
      >
        <Church className="size-6" aria-hidden />
      </span>

      <span className="flex flex-col">
        <span
          className={cn(
            'text-title-medium',
            inverted ? 'text-inverse-on-surface' : 'text-on-surface',
          )}
        >
          {church.shortName}
        </span>
        <span
          className={cn(
            'text-label-small',
            inverted ? 'text-inverse-on-surface/70' : 'text-on-surface-variant',
          )}
        >
          {church.address.city.toUpperCase()}
        </span>
      </span>
    </span>
  );
}
