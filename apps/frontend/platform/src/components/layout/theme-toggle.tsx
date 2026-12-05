'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { IconButton } from '@/components/ui/icon-button';

export const THEME_STORAGE_KEY = 'igreja-theme';

/**
 * O tema vive fora do React: esta no atributo data-theme do <html> e na
 * preferencia do sistema. Por isso e lido com useSyncExternalStore em vez de
 * um estado copiado dentro de um efeito.
 */
function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  query.addEventListener('change', onChange);

  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  return () => {
    query.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

function isDarkNow(): boolean {
  const explicit = document.documentElement.dataset['theme'];
  if (explicit === 'dark') return true;
  if (explicit === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** No servidor assumimos claro; o cliente corrige na hidratacao. */
function isDarkOnServer(): boolean {
  return false;
}

/**
 * Alterna entre o tema claro e o escuro do M3.
 *
 * Por defeito segue o sistema; assim que o utilizador escolhe, a preferencia
 * fica guardada e e aplicada antes da primeira pintura pelo script inline do
 * layout (ver themeScript).
 */
export function ThemeToggle() {
  const t = useTranslations('theme');
  const isDark = useSyncExternalStore(subscribe, isDarkNow, isDarkOnServer);

  function toggle() {
    const next = isDark ? 'light' : 'dark';
    document.documentElement.dataset['theme'] = next;
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  }

  return (
    <IconButton onClick={toggle} aria-label={isDark ? t('toLight') : t('toDark')}>
      {isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </IconButton>
  );
}

/**
 * Script que corre antes da primeira pintura para nao haver um instante com o
 * tema errado. Fica inline no <head> do layout.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t){document.documentElement.dataset.theme=t}}catch(e){}})();`;
