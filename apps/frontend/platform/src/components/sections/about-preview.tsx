import { Check, Church } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { churchStats } from '@/config/church';
import { LinkButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MediaPlaceholder } from '@/components/ui/media-placeholder';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/motion';
import { SectionHeading } from '@/components/ui/section-heading';

const highlightKeys = ['open', 'transparency', 'community', 'languages'] as const;

interface AboutPreviewProps {
  /** Em /sobre o titulo ja esta no cabecalho da pagina -- nao se repete aqui. */
  showHeading?: boolean;
  /** O botao "saber mais" so faz sentido fora da propria pagina /sobre. */
  showAction?: boolean;
}

export function AboutPreview({ showHeading = true, showAction = true }: AboutPreviewProps) {
  const t = useTranslations('about');
  const tCommon = useTranslations('common');
  const tImages = useTranslations('images');

  return (
    <section className="bg-surface-container-low py-16 lg:py-24">
      <div className="container-page">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal variant="fade" className="min-w-0">
            <MediaPlaceholder
              src="/images/templo-interior.jpg"
              alt={tImages('about')}
              icon={Church}
              tone="primary"
              className="aspect-4/3 w-full rounded-lg"
              sizes="(min-width: 1024px) 50vw, 100vw"
            />

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {churchStats.map((stat) => (
                <Card key={stat.key} variant="filled" className="px-3 py-4 text-center">
                  <dd className="text-headline-small text-primary">{stat.value}</dd>
                  <dt className="mt-1 text-body-small text-on-surface-variant">
                    {t(`stats.${stat.key}` as 'stats.members')}
                  </dt>
                </Card>
              ))}
            </dl>
          </Reveal>

          <div className="min-w-0">
            {showHeading ? (
              <SectionHeading
                eyebrow={t('eyebrow')}
                title={t('title')}
                description={t('description')}
              />
            ) : null}

            <Reveal delay={0.1}>
              <p className="mt-5 text-body-large text-on-surface-variant">
                {t('paragraphs.first')}
              </p>
              <p className="mt-4 text-body-large text-on-surface-variant">
                {t('paragraphs.second')}
              </p>
            </Reveal>

            <Stagger as="ul" className="mt-8 grid gap-3 sm:grid-cols-2">
              {highlightKeys.map((key) => (
                <StaggerItem
                  key={key}
                  as="li"
                  className="flex items-start gap-3 text-body-medium text-on-surface"
                >
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Check className="size-3" aria-hidden />
                  </span>
                  {t(`highlights.${key}` as 'highlights.open')}
                </StaggerItem>
              ))}
            </Stagger>

            {showAction ? (
              <Reveal delay={0.15}>
                <LinkButton href="/sobre" variant="tonal" className="mt-8">
                  {tCommon('learnMore')}
                </LinkButton>
              </Reveal>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
