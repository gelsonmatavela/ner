'use client';

import { Menu, Phone, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { primaryPhone } from '@/config/church';
import { navigationLinks, primaryAction } from '@/config/navigation';
import { Link, usePathname } from '@/i18n/navigation';
import { BrandLogo } from '@/components/ui/brand-logo';
import { LinkButton } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';
import { LanguageMenu } from './language-menu';
import { ThemeToggle } from './theme-toggle';

/**
 * Top app bar do M3 (variante "small"), com gaveta de navegacao modal.
 *
 * Comportamento da norma: a barra assenta em `surface` e, assim que a pagina
 * rola, muda para `surface-container` -- e assim que o M3 marca a separacao
 * entre a barra e o conteudo, em vez de usar uma sombra.
 */
/**
 * `accountSlot` entra por propriedade e nao por import: ler a sessao precisa
 * dos cookies httpOnly, que so existem no servidor, e esta barra e de cliente
 * (tem menu, scroll e tema). Passar o componente ja renderizado e a forma de
 * os dois conviverem.
 */
interface TopAppBarProps {
  accountSlot?: React.ReactNode;
}

export function TopAppBar({ accountSlot }: TopAppBarProps) {
  const t = useTranslations('navigation');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  useEffect(() => {
    function onScroll() {
      setIsScrolled(window.scrollY > 0);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeMenu();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  function isActive(href: string) {
    return pathname === href || (href !== '/' && pathname.startsWith(href));
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-colors duration-200',
        isScrolled ? 'bg-surface-container' : 'bg-surface',
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" aria-label={tCommon('logoAlt')} className="shrink-0">
          <BrandLogo />
        </Link>

        {/* Navegacao principal: tipo "tabs" do M3, com indicador na activa. */}
        <nav aria-label={t('mainLabel')} className="hidden h-full items-stretch gap-1 xl:flex">
          {navigationLinks.map((link) => (
            <Link
              key={link.labelKey}
              href={link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={cn(
                'state-layer relative inline-flex items-center rounded-sm px-4 text-label-large transition-colors',
                isActive(link.href)
                  ? 'text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-t-full after:bg-primary'
                  : 'text-on-surface-variant hover:text-on-surface',
              )}
            >
              {t(link.labelKey as 'about')}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <a
            href={primaryPhone.href}
            className="state-layer hidden h-10 items-center gap-2 rounded-full px-3 text-label-large text-on-surface-variant lg:inline-flex"
          >
            <Phone className="size-[18px]" aria-hidden />
            {primaryPhone.label}
          </a>

          {/* Em telemovel a barra fica so com a marca, o Doar e o menu --
              o tema e o idioma passam para o fundo da gaveta. */}
          <span className="hidden sm:inline-flex">
            <ThemeToggle />
          </span>
          <span className="hidden sm:inline-flex">
            <LanguageMenu />
          </span>

          {accountSlot}

          <LinkButton href={primaryAction.href} variant="filled" className="ml-1">
            {t('donate')}
          </LinkButton>

          <IconButton
            onClick={() => setIsMenuOpen(true)}
            aria-label={t('openMenu')}
            aria-expanded={isMenuOpen}
            aria-controls="navigation-drawer"
            className="xl:hidden"
          >
            <Menu aria-hidden />
          </IconButton>
        </div>
      </div>

      {/* Navigation drawer modal: scrim + painel com canto grande na aresta interior. */}
      <div
        id="navigation-drawer"
        className={cn(
          'fixed inset-0 z-50 xl:hidden',
          isMenuOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!isMenuOpen}
      >
        <div
          onClick={closeMenu}
          className={cn(
            'absolute inset-0 bg-scrim/40 transition-opacity duration-300',
            isMenuOpen ? 'opacity-100' : 'opacity-0',
          )}
        />

        <div
          className={cn(
            'absolute right-0 top-0 flex h-full w-full max-w-90 flex-col rounded-l-xl bg-surface-container-low transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)]',
            isMenuOpen ? 'translate-x-0' : 'translate-x-full',
          )}
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-4 px-4">
            <BrandLogo />
            <IconButton onClick={closeMenu} aria-label={t('closeMenu')}>
              <X aria-hidden />
            </IconButton>
          </div>

          <nav aria-label={t('mainLabel')} className="flex-1 overflow-y-auto px-3 py-2">
            <ul className="flex flex-col gap-1">
              {navigationLinks.map((link) => (
                <li key={link.labelKey}>
                  <Link
                    href={link.href}
                    onClick={closeMenu}
                    aria-current={isActive(link.href) ? 'page' : undefined}
                    className={cn(
                      'state-layer flex h-14 items-center rounded-full px-6 text-label-large',
                      isActive(link.href)
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'text-on-surface-variant',
                    )}
                  >
                    {t(link.labelKey as 'about')}
                  </Link>
                </li>
              ))}
            </ul>

            <LinkButton
              href={primaryAction.href}
              variant="filled"
              onClick={closeMenu}
              className="mt-4 w-full"
            >
              {t('donate')}
            </LinkButton>
          </nav>

          <div className="flex shrink-0 items-center justify-between gap-4 px-6 py-4">
            <a
              href={primaryPhone.href}
              className="inline-flex items-center gap-2 text-label-large text-on-surface-variant"
            >
              <Phone className="size-[18px]" aria-hidden />
              {primaryPhone.label}
            </a>

            <div className="flex items-center gap-1 sm:hidden">
              <ThemeToggle />
              <LanguageMenu dropUp />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
