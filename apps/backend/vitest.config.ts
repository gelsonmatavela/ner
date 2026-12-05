import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Os testes nao dependem do .env local nem de uma base de dados a correr.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://igreja:igreja@localhost:5440/igreja_test?schema=public',
      JWT_ACCESS_SECRET: 'test-secret-com-pelo-menos-32-caracteres!!',
      JWT_REFRESH_SECRET: 'test-refresh-com-pelo-menos-32-caracteres!',
      LOG_LEVEL: 'silent',
      // Credenciais FALSAS do NetShop. A API e 100% live, por isso nenhum
      // teste chama a gateway a serio: o `fetch` e sempre substituido.
      NETSHOP_API_KEY: 'ns_test_sk_apenas_para_testes',
      NETSHOP_WALLET_ID: '418207',
      NETSHOP_WEBHOOK_SECRET: 'segredo-de-webhook-para-testes',
    },
  },
});
