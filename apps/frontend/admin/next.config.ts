import type { NextConfig } from 'next';

/**
 * Nota sobre `cacheComponents`: a Platform tem-no ligado porque vive de
 * paginas publicas pre-renderizadas. Aqui NAO se liga, de proposito -- nao ha
 * uma unica rota do painel que possa ser pre-renderizada: todas dependem da
 * sessao de quem entrou e todas mostram numeros que nao podem estar velhos.
 * Liga-lo so obrigaria a embrulhar cada pagina em <Suspense> para contornar
 * um cache que nunca se usaria.
 */
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // Pacote do monorepo publicado em TypeScript compilado (dist/).
  transpilePackages: ['@igreja/shared'],
};

export default nextConfig;
