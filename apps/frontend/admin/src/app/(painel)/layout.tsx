import { LogOut } from 'lucide-react';
import { hasAtLeastRole, ROLE_LABELS } from '@igreja/shared';
import { logoutAction } from '@/app/actions/auth';
import { NavLinks } from '@/components/layout/nav-links';
import { NAV } from '@/config/navigation';
import { CHURCH_SLUG } from '@/lib/church';
import { requireSession } from '@/lib/session';

/**
 * A casca do painel.
 *
 * Ha uma unica chamada a `requireSession()` -- aqui -- e ela cobre todas as
 * paginas do grupo (painel). Cada pagina volta a pedir a sessao para ter o
 * papel a mao, mas essa segunda chamada nao custa nada: o `cache()` do React
 * garante uma unica ida a API por pedido.
 *
 * O menu e filtrado pelo papel AQUI, no servidor. Enviar a lista toda e
 * esconder com CSS poria no HTML os nomes das seccoes que aquela pessoa nao
 * pode ver.
 *
 * Para o cliente atravessam so os caminhos, nao os itens: cada item leva um
 * icone, que e uma funcao, e funcoes nao se serializam atraves da fronteira.
 */
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireSession();
  const permitidos = NAV.filter((item) => hasAtLeastRole(role, item.minRole)).map(
    (item) => item.href,
  );

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      {/*
        Coluna fixa a partir de lg. No telemovel vira a tira por baixo do topo.

        `sticky` com `h-dvh` e nao `fixed`: assim a coluna continua a ocupar
        lugar na linha flex e o conteudo encolhe ao lado dela sozinho. Com
        `fixed` ela saia do fluxo e era preciso compensar a largura com uma
        margem do outro lado -- dois numeros a ter de bater certo para sempre.

        O `overflow-y-auto` no <nav> e o que falta para a coluna ser mesmo
        estatica: num ecra baixo, ou quando o menu crescer, e o menu que rola
        dentro dela em vez de empurrar a pagina.
      */}
      <aside className="hidden w-64 shrink-0 border-r border-outline-variant bg-surface-container-low lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="px-6 py-5">
          <p className="text-title-medium text-on-surface">Igreja NER</p>
          <p className="text-body-small text-on-surface-variant">Painel de gestao</p>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Seccoes do painel">
          <NavLinks hrefs={permitidos} layout="rail" />
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-outline-variant bg-surface">
          <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="truncate text-title-small text-on-surface lg:hidden">Painel NER</p>
              <p className="hidden text-body-small text-on-surface-variant lg:block">
                /{CHURCH_SLUG}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="min-w-0 text-right">
                <p className="truncate text-label-large text-on-surface">{user.name}</p>
                <p className="truncate text-body-small text-on-surface-variant">
                  {ROLE_LABELS[role]}
                </p>
              </div>

              {/*
                Sair e um formulario POST e nao um link: um GET que termina a
                sessao e disparado por qualquer <img> numa pagina qualquer, e
                a pessoa so descobre quando se ve de volta na entrada.
              */}
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="state-layer inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant"
                  aria-label="Terminar sessao"
                  title="Terminar sessao"
                >
                  <LogOut className="size-5" aria-hidden />
                </button>
              </form>
            </div>
          </div>

          <nav className="border-t border-outline-variant lg:hidden" aria-label="Seccoes do painel">
            <NavLinks hrefs={permitidos} layout="strip" />
          </nav>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
