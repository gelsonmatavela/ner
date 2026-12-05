import type { LucideIcon } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * Moldura de imagem com substituto honesto.
 *
 * O site e entregue sem fotografias reais da igreja. Em vez de inventar
 * imagens, cada espaco de foto pinta uma superficie M3 com um icone. Assim que
 * existir uma fotografia em /public/images, basta preencher `src` no ficheiro
 * de configuracao correspondente e a foto aparece no mesmo sitio.
 */
export type MediaTone = 'primary' | 'secondary' | 'tertiary' | 'surface';

const toneStyles: Record<MediaTone, string> = {
  primary: 'bg-primary-container text-on-primary-container/40',
  secondary: 'bg-secondary-container text-on-secondary-container/40',
  tertiary: 'bg-tertiary-container text-on-tertiary-container/40',
  surface: 'bg-surface-container-high text-on-surface-variant/40',
};

interface MediaPlaceholderProps {
  src?: string | null;
  alt: string;
  icon: LucideIcon;
  tone?: MediaTone;
  className?: string;
  sizes?: string;
  /** Imagem acima da dobra: desliga o lazy loading e pede prioridade ao browser. */
  eager?: boolean;
}

export function MediaPlaceholder({
  src,
  alt,
  icon: Icon,
  tone = 'primary',
  className,
  sizes = '(min-width: 1024px) 50vw, 100vw',
  eager = false,
}: MediaPlaceholderProps) {
  if (src) {
    return (
      <div className={cn('relative overflow-hidden', className)}>
        {/* `priority` foi depreciado no Next 16; usa-se loading + fetchPriority. */}
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'auto'}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        'relative flex items-center justify-center overflow-hidden',
        toneStyles[tone],
        className,
      )}
    >
      <Icon className="size-16 lg:size-24" strokeWidth={1} aria-hidden />
    </div>
  );
}
