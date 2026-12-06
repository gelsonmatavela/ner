import {
  Banknote,
  HeartHandshake,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@igreja/shared';

/**
 * O menu do painel.
 *
 * Cada entrada declara o papel minimo que a ve. Esconder nao e proteger -- o
 * backend valida sempre -- mas um menu que leva a um 403 e pior do que um
 * menu mais curto: ensina as pessoas a ignorar erros de permissao.
 *
 * A ordem e a do trabalho, nao a alfabetica: ve-se o resumo, depois o que
 * entrou (encomendas), o que se vende (catalogo), para quem vai
 * (beneficiarios) e o que ja saiu (liquidacoes).
 */
export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  minRole: Role;
  /** Marca o item activo tambem nas sub-rotas (ex.: /encomendas/abc). */
  prefix?: boolean;
}

export const NAV: NavItem[] = [
  { href: '/', label: 'Resumo', icon: LayoutDashboard, minRole: 'TREASURER' },
  { href: '/encomendas', label: 'Encomendas', icon: Receipt, minRole: 'TREASURER', prefix: true },
  { href: '/catalogo', label: 'Catalogo', icon: Package, minRole: 'TREASURER' },
  { href: '/beneficiarios', label: 'Beneficiarios', icon: Users, minRole: 'TREASURER' },
  { href: '/liquidacoes', label: 'Liquidacoes', icon: Banknote, minRole: 'TREASURER' },
  /*
   * CHURCH_ADMIN e nao TREASURER: aprovar quem atende e um acto da
   * administracao da igreja, nao da tesouraria. E continua a nao dar acesso
   * nenhum a consultas -- ver `src/lib/therapy.ts`.
   */
  { href: '/terapia', label: 'Terapia', icon: HeartHandshake, minRole: 'CHURCH_ADMIN' },
  { href: '/configuracoes', label: 'Configuracoes', icon: Settings, minRole: 'TREASURER' },
];
