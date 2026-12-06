'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV } from '@/config/navigation';
import { cn } from '@/lib/utils';

/**
 * Os links do menu, com o actual marcado.
 *
 * Componente de cliente so por causa do `usePathname`.
 *
 * RECEBE CAMINHOS, NAO ITENS. A decisao de quem ve o que continua a ser do
 * servidor -- o layout filtra `NAV` pelo papel e manda so os `href` que
 * sobraram -- mas a travessia e de strings. Os itens de `NAV` levam um icone,
 * que e uma funcao, e funcoes nao atravessam a fronteira servidor/cliente: o
 * React recusa-se a serializa-las e a pagina responde 500.
 */
interface NavLinksProps {
  /** Os caminhos que esta pessoa pode ver, ja decididos no servidor. */
  hrefs: string[];
  /** `rail` e a coluna fixa; `strip` e a tira horizontal do telemovel. */
  layout: 'rail' | 'strip';
}

export function NavLinks({ hrefs, layout }: NavLinksProps) {
  const caminho = usePathname();
  const itens = NAV.filter((item) => hrefs.includes(item.href));

  return (
    <ul
      className={cn(
        layout === 'rail'
          ? 'flex flex-col gap-1'
          : 'no-scrollbar flex gap-1 overflow-x-auto px-2 py-2',
      )}
    >
      {itens.map((item) => {
        const activo = item.prefix
          ? caminho === item.href || caminho.startsWith(`${item.href}/`)
          : caminho === item.href;

        return (
          <li key={item.href} className={layout === 'strip' ? 'shrink-0' : undefined}>
            <Link
              href={item.href}
              // Isto e o que leitores de ecra usam para anunciar "pagina
              // actual" -- a cor de fundo sozinha nao lhes diz nada.
              aria-current={activo ? 'page' : undefined}
              className={cn(
                'state-layer flex items-center gap-3 rounded-full px-4 text-label-large transition-colors',
                layout === 'rail' ? 'h-12' : 'h-10',
                activo
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant',
              )}
            >
              <item.icon className="size-5 shrink-0" aria-hidden />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
