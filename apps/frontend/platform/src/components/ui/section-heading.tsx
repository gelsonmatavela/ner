import { cn } from '@/lib/utils';
import { Reveal } from './motion';

interface SectionHeadingProps {
  /** Sobrescrito curto, em label-large sobre a cor terciaria. */
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
}

/**
 * Cabecalho de seccao com a escala tipografica do M3:
 * headline-medium no titulo (headline-large em ecras largos) e body-large na
 * descricao, sobre on-surface-variant.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
}: SectionHeadingProps) {
  return (
    <Reveal className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow ? <p className="text-label-large text-tertiary">{eyebrow}</p> : null}

      <h2
        className={cn(
          'text-headline-medium text-on-surface lg:text-headline-large',
          eyebrow && 'mt-2',
        )}
      >
        {title}
      </h2>

      {description ? (
        <p className="mt-4 text-body-large text-on-surface-variant">{description}</p>
      ) : null}
    </Reveal>
  );
}
