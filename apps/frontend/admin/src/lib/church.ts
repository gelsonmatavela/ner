/**
 * A igreja que este painel gere.
 *
 * O backend e multi-tenant e todas as rotas sao `/v1/churches/:churchId/...`,
 * mas aceitam o slug no lugar do id (ver `resolveChurch` no backend). Enquanto
 * houver uma instalacao por igreja, o slug chega e evita uma chamada so para
 * descobrir o id.
 *
 * Quando o painel passar a servir varias igrejas -- o selector de filial da
 * seccao 5 do guia -- isto deixa de ser uma constante e passa a sair da
 * sessao. Esta num ficheiro so para esse dia mexer num sitio.
 */
export const CHURCH_SLUG = process.env.NEXT_PUBLIC_CHURCH_SLUG ?? 'ner';

/** Prefixo das rotas da API desta igreja. */
export const churchPath = `/v1/churches/${CHURCH_SLUG}`;
