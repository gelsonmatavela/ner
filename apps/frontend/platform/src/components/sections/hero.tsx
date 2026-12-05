'use client';

import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { heroActions, heroSlides, SLIDE_DURATION_MS } from '@/config/hero-slides';
import { LinkButton } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Hero rotativo com fotografia.
 *
 * O veu por cima da foto e uma cor CHAPADA a 62% -- nao um gradiente -- para o
 * texto branco ter sempre contraste suficiente, venha a imagem clara ou escura.
 */
export function Hero() {
  const t = useTranslations('hero');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const activeSlide = heroSlides[activeIndex] ?? heroSlides[0]!;

  useEffect(() => {
    function onVisibilityChange() {
      setIsPaused(document.hidden);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % heroSlides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('carouselLabel')}
      className="relative isolate flex min-h-[32rem] items-center overflow-hidden bg-[#0b1a12] lg:min-h-[40rem]"
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={activeSlide.key}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeInOut' }}
        >
          <Image
            src={activeSlide.image}
            alt={t(`slides.${activeSlide.key}.imageAlt` as 'slides.welcome.imageAlt')}
            fill
            sizes="100vw"
            loading={activeIndex === 0 ? 'eager' : 'lazy'}
            fetchPriority={activeIndex === 0 ? 'high' : 'auto'}
            className="object-cover"
          />
          <div className="absolute inset-0 bg-[#0b1a12]/62" />
        </motion.div>
      </AnimatePresence>

      <div className="container-page relative w-full py-16 text-white lg:py-24">
        <div className="max-w-2xl">
          {/* Reserva espaco para o slide mais alto, para os botoes nao saltarem. */}
          <div className="min-h-56 sm:min-h-64 lg:min-h-72">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.key}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
              >
                <p className="text-label-large text-white/80">
                  {t(`slides.${activeSlide.key}.eyebrow` as 'slides.welcome.eyebrow')}
                </p>
                <h1 className="mt-3 text-display-small sm:text-display-medium lg:text-display-large">
                  {t(`slides.${activeSlide.key}.title` as 'slides.welcome.title')}
                </h1>
                <p className="mt-4 max-w-xl text-body-large text-white/85">
                  {t(`slides.${activeSlide.key}.description` as 'slides.welcome.description')}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Fora do carrossel: as accoes nunca mudam nem se mexem. */}
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href={heroActions.primaryHref} variant="filled">
              {t('primaryAction')}
            </LinkButton>
            <LinkButton href={heroActions.secondaryHref} variant="outlinedCurrent">
              {t('secondaryAction')}
            </LinkButton>
          </div>

          <div className="mt-10 flex items-center gap-2">
            {heroSlides.map((slide, index) => (
              <button
                key={slide.key}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={t(`slides.${slide.key}.eyebrow` as 'slides.welcome.eyebrow')}
                aria-current={index === activeIndex}
                className={cn(
                  'h-1 rounded-full transition-all duration-300',
                  index === activeIndex ? 'w-10 bg-white' : 'w-5 bg-white/40',
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
