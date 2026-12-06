/**
 * Junta classes ignorando valores falsos.
 *
 * Nao usamos clsx/tailwind-merge: as classes do painel sao escritas a mao.
 *
 * ATENCAO: isto concatena, nao resolve conflitos. Passar `hidden` a um
 * componente cuja base ja tem `inline-flex` nao esconde nada -- ganha a classe
 * que o Tailwind gerar por ultimo.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** Le um campo de texto de um FormData, ja aparado. */
export function readText(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

/** Le um numero inteiro de um FormData. Devolve null se estiver vazio ou torto. */
export function readInt(form: FormData, field: string): number | null {
  const raw = readText(form, field);
  if (raw === '') return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : null;
}

/** Caixa de verificacao: o HTML so envia o campo quando esta marcada. */
export function readBool(form: FormData, field: string): boolean {
  return form.get(field) !== null;
}

/**
 * Lista escrita a virgula ("luto, ansiedade") -> ['luto', 'ansiedade'].
 *
 * Sem entradas vazias: "luto, , ansiedade," escreve-se mais vezes do que se
 * admite, e uma especialidade vazia passava a filtrar a lista publica por ''.
 */
export function readList(form: FormData, field: string): string[] {
  return readText(form, field)
    .split(',')
    .map((parte) => parte.trim())
    .filter(Boolean);
}
