/**
 * Loja da igreja. CONTEUDO DE DEMONSTRACAO (fase 7 do backend).
 *
 * A loja e uma das fontes de renda do projecto: produtos feitos pelos
 * ministerios e pela comunidade. Precos em centavos.
 */
export type ProductCategory = 'books' | 'apparel' | 'crafts' | 'food';

export const products = [
  {
    key: 'devotional',
    category: 'books',
    priceCents: 45000,
    inStock: true,
    image: null,
  },
  {
    key: 'studyBible',
    category: 'books',
    priceCents: 180000,
    inStock: true,
    image: null,
  },
  {
    key: 'choirShirt',
    category: 'apparel',
    priceCents: 65000,
    inStock: true,
    image: null,
  },
  {
    key: 'capulanaBag',
    category: 'crafts',
    priceCents: 85000,
    inStock: true,
    image: null,
  },
  {
    key: 'beadedBracelet',
    category: 'crafts',
    priceCents: 15000,
    inStock: false,
    image: null,
  },
  {
    key: 'honeyJar',
    category: 'food',
    priceCents: 35000,
    inStock: true,
    image: null,
  },
  {
    key: 'cashewPack',
    category: 'food',
    priceCents: 28000,
    inStock: true,
    image: null,
  },
  {
    key: 'worshipAlbum',
    category: 'books',
    priceCents: 30000,
    inStock: true,
    image: '/images/palco-louvor.jpg',
  },
] as const satisfies ReadonlyArray<{
  key: string;
  category: ProductCategory;
  priceCents: number;
  inStock: boolean;
  image: string | null;
}>;

export type Product = (typeof products)[number];

export const productCategories = [
  'books',
  'apparel',
  'crafts',
  'food',
] as const satisfies ReadonlyArray<ProductCategory>;
