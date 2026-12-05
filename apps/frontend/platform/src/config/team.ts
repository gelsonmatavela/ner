/**
 * Lideranca. CONTEUDO DE DEMONSTRACAO -- nomes ficticios.
 * `image: null` mostra as iniciais num bloco de cor em vez de uma fotografia.
 */
export const team = [
  { key: 'pastorSamuel', name: 'Samuel Mabjaia', image: null },
  { key: 'pastoraLidia', name: 'Lídia Chissano', image: null },
  { key: 'deaconJoao', name: 'João Tembe', image: null },
  { key: 'treasurerAna', name: 'Ana Macuacua', image: null },
] as const satisfies ReadonlyArray<{
  key: string;
  name: string;
  image: string | null;
}>;

export type TeamMember = (typeof team)[number];

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
