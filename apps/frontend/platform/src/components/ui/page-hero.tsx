import { cn } from '@/lib/utils';

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  description?: string;
  tone?: 'primary' | 'secondary' | 'tertiary';
}

/**
 * Cabecalho das paginas internas.
 *
 * E um bloco de "container" do M3 (primary/secondary/tertiary-container): cor
 * suave, texto escuro, sem imagem nem gradiente. O titulo usa display-small e
 * sobe para display-medium em ecras largos.
 */
const toneStyles = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
} as const;

export function PageHero({ eyebrow, title, description, tone = 'primary' }: PageHeroProps) {
  return (
    <section className={cn('py-16 lg:py-20', toneStyles[tone])}>
      <div className="container-page">
        <div className="max-w-3xl">
          {eyebrow ? <p className="text-label-large opacity-80">{eyebrow}</p> : null}
          <h1 className="mt-2 text-display-small lg:text-display-medium">{title}</h1>
          {description ? (
            <p className="mt-4 max-w-2xl text-body-large opacity-90">{description}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
