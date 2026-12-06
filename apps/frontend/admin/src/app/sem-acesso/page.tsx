import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';
import { logoutAction } from '@/app/actions/auth';
import { Button } from '@/components/ui/button';
import { getCurrentUser, roleOf } from '@/lib/session';

export const metadata: Metadata = { title: 'Sem acesso' };

/**
 * Sessao aberta, mas sem papel para esta seccao.
 *
 * Fora do grupo (painel) de proposito: se vivesse la dentro, o
 * `requireSession()` do layout reencaminhava para ca, e para ca outra vez.
 *
 * Tem botao de sair porque e quase sempre o que falta: a pessoa entrou com a
 * conta errada e, sem este botao, ficava fechada num ecra que lhe diz que nao
 * pode estar la e nao lhe deixa fazer nada quanto a isso.
 */
export default async function SemAcessoPage() {
  const user = await getCurrentUser();
  const papel = roleOf(user);

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md text-center">
        <ShieldAlert className="mx-auto size-10 text-on-surface-variant" aria-hidden />

        <h1 className="mt-4 text-headline-small text-on-surface">Esta seccao nao e sua</h1>

        <p className="mt-2 text-body-medium text-on-surface-variant">
          {papel
            ? 'A sua conta nao tem permissao para esta parte do painel. Se precisa dela, fale com a administracao da igreja.'
            : 'A sua conta nao esta ligada a esta igreja.'}
        </p>

        <form action={logoutAction} className="mt-6">
          <Button type="submit" variant="outlined">
            Entrar com outra conta
          </Button>
        </form>
      </div>
    </div>
  );
}
