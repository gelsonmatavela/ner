import { CircleUser, LogIn } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCurrentUser } from '@/lib/session';

/**
 * Atalho para a conta, na barra de topo.
 *
 * Componente de SERVIDOR dentro da barra, que e de cliente. E por isso que
 * entra como `children` e nao como import directo: ler a sessao exige cookies
 * httpOnly, e esses so existem no servidor.
 *
 * Mostra o primeiro nome quando ha sessao. Ver o proprio nome na barra e a
 * forma mais rapida de alguem perceber se esta ou nao autenticado -- mais do
 * que um icone que muda de forma.
 */
export async function AccountLink() {
  const [user, t] = await Promise.all([getCurrentUser(), getTranslations('auth')]);

  if (!user) {
    return (
      <Link
        href="/entrar"
        className="state-layer hidden h-10 items-center gap-2 rounded-full px-3 text-label-large text-on-surface-variant sm:inline-flex"
      >
        <LogIn className="size-[18px]" aria-hidden />
        {t('login.submit')}
      </Link>
    );
  }

  const primeiroNome = user.name.split(' ')[0] ?? user.name;

  return (
    <Link
      href="/conta"
      className="state-layer inline-flex h-10 items-center gap-2 rounded-full px-3 text-label-large text-on-surface"
      title={t('signedInAs', { name: user.name })}
    >
      <CircleUser className="size-[18px]" aria-hidden />
      <span className="hidden sm:inline">{primeiroNome}</span>
    </Link>
  );
}
