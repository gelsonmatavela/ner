import { Hammer, Leaf, Stethoscope, Utensils } from 'lucide-react';

/**
 * Projectos de sustentabilidade -- o coracao da ideia "Igreja Sustentavel":
 * a igreja gera renda e devolve a comunidade, com contas a vista.
 *
 * CONTEUDO DE DEMONSTRACAO. Valores em centavos.
 */
export const projects = [
  {
    key: 'communityFarm',
    icon: Leaf,
    raisedCents: 18_500_00,
    goalCents: 25_000_00,
    status: 'active',
  },
  {
    key: 'soupKitchen',
    icon: Utensils,
    raisedCents: 9_200_00,
    goalCents: 12_000_00,
    status: 'active',
  },
  {
    key: 'healthPost',
    icon: Stethoscope,
    raisedCents: 32_000_00,
    goalCents: 60_000_00,
    status: 'active',
  },
  {
    key: 'templeRoof',
    icon: Hammer,
    raisedCents: 40_000_00,
    goalCents: 40_000_00,
    status: 'completed',
  },
] as const satisfies ReadonlyArray<{
  key: string;
  icon: typeof Leaf;
  raisedCents: number;
  goalCents: number;
  status: 'active' | 'completed';
}>;

export type Project = (typeof projects)[number];

export function progressPercent(project: Project): number {
  if (project.goalCents <= 0) return 0;
  return Math.min(100, Math.round((project.raisedCents / project.goalCents) * 100));
}

/**
 * Relatorio publico resumido (a pagina /transparencia da seccao 6 do guia
 * chega quando o modulo de financas estiver ligado).
 */
export const transparencySummary = [
  { key: 'ministries', percent: 42 },
  { key: 'community', percent: 28 },
  { key: 'operations', percent: 20 },
  { key: 'reserve', percent: 10 },
] as const;
