import Image from 'next/image';
import { cn } from '@/lib/utils';

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  description?: string;
  /** Fotografia de fundo. Sem ela, o cabecalho cai num container do M3. */
  image?: string;
  imageAlt?: string;
  tone?: 'primary' | 'secondary' | 'tertiary';
}

const toneStyles = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
} as const;

/**
 * Cabecalho das paginas internas.
 *
 * Com fotografia: imagem a toda a largura e um veu de cor chapada por cima,
 * para o texto branco se ler. Sem fotografia: um container do M3.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  image,
  imageAlt,
  tone = 'primary',
}: PageHeroProps) {
  return (
    <section
      className={cn(
        'relative isolate overflow-hidden py-16 lg:py-20',
        image ? 'bg-[#0b1a12] text-white' : toneStyles[tone],
      )}
    >
      {image ? (
        <>
          <Image
            src={image}
            alt={imageAlt ?? ''}
            fill
            sizes="100vw"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-[#0b1a12]/66" />
        </>
      ) : null}

      <div className="container-page relative">
        <div className="max-w-3xl">
          {eyebrow ? (
            <p className={cn('text-label-large', image ? 'text-white/80' : 'opacity-80')}>
              {eyebrow}
            </p>
          ) : null}
          <h1 className="mt-2 text-display-small lg:text-display-medium">{title}</h1>
          {description ? (
            <p
              className={cn(
                'mt-4 max-w-2xl text-body-large',
                image ? 'text-white/85' : 'opacity-90',
              )}
            >
              {description}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
