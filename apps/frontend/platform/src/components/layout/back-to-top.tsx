'use client';

import { ArrowUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Fab } from '@/components/ui/fab';
import { cn } from '@/lib/utils';

/** FAB pequeno do M3, no canto inferior direito. */
export function BackToTop() {
  const t = useTranslations('common');
  const [isVisible, setIsVisible] = useState(false);
  const [isOverFooter, setIsOverFooter] = useState(false);

  useEffect(() => {
    function onScroll() {
      setIsVisible(window.scrollY > 600);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Esconde-se sobre a linha de creditos para nao tapar o texto.
  useEffect(() => {
    const bar = document.getElementById('footer-bottom-bar');
    if (!bar) return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsOverFooter(Boolean(entry?.isIntersecting)),
      { threshold: 0 },
    );
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const show = isVisible && !isOverFooter;

  return (
    <Fab
      icon={ArrowUp}
      size="small"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label={t('backToTop')}
      tabIndex={show ? 0 : -1}
      className={cn(
        'fixed bottom-6 right-6 z-40 transition-opacity duration-300',
        show ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    />
  );
}
