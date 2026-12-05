'use client';

import { Check, Languages } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { localeNames, locales, type Locale } from '@/i18n/routing';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';

/**
 * Menu do M3 para escolher o idioma.
 *
 * Segue a norma: superficie surface-container, canto extra-pequeno, elevacao 2,
 * itens de 48dp com marca de seleccao a direita.
 */
export function LanguageMenu({ dropUp = false }: { dropUp?: boolean }) {
  const t = useTranslations('navigation');
  const activeLocale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) return;

    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  function selectLocale(locale: Locale) {
    setIsOpen(false);
    if (locale === activeLocale) return;
    // O pathname do next-intl ja vem sem prefixo, por isso a pagina mantem-se.
    startTransition(() => {
      router.replace(pathname, { locale });
    });
  }

  return (
    <div ref={containerRef} className="relative">
      <IconButton
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={t('language')}
        className={cn(isPending && 'opacity-60')}
      >
        <Languages aria-hidden />
      </IconButton>

      <AnimatePresence>
        {isOpen ? (
          <motion.ul
            id={menuId}
            role="menu"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15, ease: [0.2, 0, 0, 1] }}
            className={cn(
              'absolute right-0 z-50 min-w-48 origin-top-right overflow-hidden rounded-xs bg-surface-container py-2 shadow-level2',
              dropUp ? 'bottom-full mb-2 origin-bottom-right' : 'top-full mt-2',
            )}
          >
            {locales.map((locale) => (
              <li key={locale} role="none">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={locale === activeLocale}
                  onClick={() => selectLocale(locale)}
                  className="state-layer flex h-12 w-full items-center justify-between gap-3 px-3 text-label-large text-on-surface"
                >
                  {localeNames[locale]}
                  {locale === activeLocale ? (
                    <Check className="size-[18px] text-primary" aria-hidden />
                  ) : null}
                </button>
              </li>
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
