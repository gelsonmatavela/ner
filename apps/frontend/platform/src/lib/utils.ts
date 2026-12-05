/**
 * Junta classes ignorando valores falsos.
 *
 * Nao usamos clsx/tailwind-merge: as classes do site sao escritas a mao.
 *
 * ATENCAO: isto concatena, nao resolve conflitos. Passar `hidden` a um
 * componente cuja base ja tem `inline-flex` nao esconde nada -- ganha a classe
 * que o Tailwind gerar por ultimo. Quando for preciso esconder um componente
 * de forma responsiva, use um elemento a volta (ex.: <span className="hidden
 * lg:block">) em vez de competir com as classes da base.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
