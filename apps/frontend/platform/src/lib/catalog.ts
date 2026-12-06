import 'server-only';

/**
 * Leitura do catalogo.
 *
 * Nada disto usa cache: stock e lugares disponiveis mudam a cada compra, e
 * mostrar um bilhete que ja nao existe custa mais do que uma consulta extra.
 * Quem chegar ao botao de comprar com um numero velho leva um erro em vez da
 * compra -- e nesse momento ja e tarde para explicar.
 */
import { cacheLife, cacheTag } from 'next/cache';
import { ApiError, publicApi } from './api';
import type { CatalogItem, Paginated, RevenueSource } from './types';

export const CHURCH_SLUG = process.env.NEXT_PUBLIC_CHURCH_SLUG ?? 'ner';

/**
 * As quatro seccoes do catalogo no site.
 *
 * Uma tabela so, porque os dois factos andam sempre juntos: que fonte de
 * receita a seccao mostra e em que caminho vive. Separados, mais cedo ou mais
 * tarde a loja passava a apontar para /eventos. A chave e tambem a da traducao
 * do nome, em `catalog.sections`.
 */
export const SECTIONS = {
  shop: { source: 'PRODUCT', path: '/loja' },
  content: { source: 'DIGITAL', path: '/conteudo' },
  events: { source: 'EVENT_TICKET', path: '/eventos' },
  courses: { source: 'COURSE', path: '/cursos' },
} as const satisfies Record<string, { source: RevenueSource; path: string }>;

export type Section = keyof typeof SECTIONS;

/** O caminho de volta, a partir da fonte de receita de um artigo. */
const PATH_BY_SOURCE: Record<string, string> = Object.fromEntries(
  Object.values(SECTIONS).map(({ source, path }) => [source, path]),
);

export function catalogPath(item: Pick<CatalogItem, 'source' | 'slug'>): string {
  return `${PATH_BY_SOURCE[item.source] ?? '/loja'}/${item.slug}`;
}

/**
 * Ja passou a hora de fim?
 *
 * Vive aqui, com a leitura do catalogo, e nao dentro do componente: olhar para
 * o relogio e ir buscar dados de fora, tal como chamar a API, e um render tem
 * de dar sempre o mesmo ecra para os mesmos dados. Assim a resposta e decidida
 * uma vez, quando a pagina se monta no servidor, e desce ate ao ecra como mais
 * um campo do artigo.
 */
export function hasEnded(item: Pick<CatalogItem, 'endsAt'>): boolean {
  return item.endsAt !== null && new Date(item.endsAt).getTime() < Date.now();
}

export async function listCatalog(source: RevenueSource): Promise<CatalogItem[]> {
  const page = await publicApi<Paginated<CatalogItem>>(
    `/v1/churches/${CHURCH_SLUG}/catalog?source=${source}&active=true&pageSize=100`,
  );
  return page.data;
}

/** Devolve null quando nao existe, para a pagina chamar `notFound()`. */
export async function getCatalogItem(slug: string): Promise<CatalogItem | null> {
  try {
    return await publicApi<CatalogItem>(
      `/v1/churches/${CHURCH_SLUG}/catalog/${encodeURIComponent(slug)}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}

/**
 * Catalogo vazio quando a API nao responde.
 *
 * O site e sobretudo uma igreja a apresentar-se: o backend em baixo deve
 * esconder a loja, nao derrubar a pagina inteira com um erro.
 */
export async function listCatalogSafe(source: RevenueSource): Promise<CatalogItem[]> {
  try {
    return await listCatalog(source);
  } catch {
    return [];
  }
}

/**
 * Nome e resumo de um artigo, para o `<title>` e a meta descricao.
 *
 * EM CACHE, ao contrario de tudo o resto neste ficheiro. A razao e que o
 * `generateMetadata` corre fora de qualquer `<Suspense>` -- e por isso o Next
 * exige que os seus dados sejam cacheaveis -- e porque o que esta aqui dentro
 * nao precisa de ser exacto ao segundo: um titulo com cinco minutos de atraso
 * nao engana ninguem. O stock e os lugares continuam a vir sem cache, pelo
 * caminho normal, porque esses nao podem estar errados nem por um minuto.
 */
export async function getCatalogMeta(
  slug: string,
): Promise<{ name: string; summary: string | null } | null> {
  'use cache';
  cacheLife('minutes');
  cacheTag(`catalog:${slug}`);

  try {
    const item = await publicApi<CatalogItem>(
      `/v1/churches/${CHURCH_SLUG}/catalog/${encodeURIComponent(slug)}`,
      { revalidate: 300 },
    );
    return { name: item.name, summary: item.summary };
  } catch {
    // Sem titulo proprio, a pagina herda o do layout. Nao vale a pena
    // derrubar o build por causa de uma meta tag.
    return null;
  }
}
