# Backend

API da Igreja Sustentavel: Express 5, TypeScript strict, Prisma 7 (PostgreSQL),
Zod 4 e OpenAPI.

## Arrancar

```bash
pnpm docker:up                          # postgres (5440) e redis (6390)
cp .env.example .env                    # e preencher os segredos
pnpm --filter backend prisma:migrate
pnpm --filter backend db:seed
pnpm --filter backend dev
```

## Estrutura

```
prisma/
  schema.prisma          modelos, enums e indices
  migrations/            historico de migrations
  seed.ts                dados minimos de desenvolvimento
src/
  config/env.ts          variaveis de ambiente validadas com Zod (falha no arranque)
  lib/                   logger (pino), prisma, erros da aplicacao
  http/
    app.ts               montagem do Express e ordem dos middlewares
    routes.ts            mapa de rotas (/health, /v1/*)
    handler.ts           route() -- validacao Zod + resposta tipada
    schemas.ts           blocos reutilizados (paginacao, erros, ids)
    middlewares/         log, rate limit, 404, error handler
  modules/<modulo>/      routes -> controller -> service -> repository
  docs/                  documento OpenAPI e export para o api-client
  generated/prisma/      cliente Prisma (gerado, fora do controlo de versoes)
  server.ts              arranque e encerramento limpo
```

## Como se escreve um modulo novo

Copiar a forma de `src/modules/churches`:

1. `<modulo>.schemas.ts` — schemas Zod da entrada e da saida. Sao a fonte da
   validacao **e** da documentacao; dar `.meta({ id })` ao que for reutilizavel.
2. `<modulo>.repository.ts` — unico ficheiro que fala com o Prisma. Filtra
   sempre por `churchId` e ignora `deletedAt != null`.
3. `<modulo>.service.ts` — regras de negocio. Nao conhece Express nem Prisma;
   lanca `AppError` quando uma regra falha.
4. `<modulo>.controller.ts` — liga schemas a servico com `route()`.
5. `<modulo>.routes.ts` — o `Router` e o fragmento `<modulo>Paths` do OpenAPI.
6. Registar o router em `src/http/routes.ts` e os paths em `src/docs/openapi.ts`.
7. `pnpm gen:api` para actualizar o cliente tipado.

## Erros

```ts
import { notFound, conflict, forbidden } from '../../lib/errors.js';

throw notFound('Igreja', 'Igreja nao encontrada.'); // 404
throw conflict('Slug ja usado.', { field: 'slug' }); // 409
```

Qualquer excepcao sai como `{ error: { code, message, details, requestId } }`.
Erros do Prisma (`P2002`, `P2003`, `P2025`) sao traduzidos automaticamente.
Em producao, um 500 nunca expoe a mensagem interna.

## Testes

```bash
pnpm --filter backend test
```

Os testes correm sem base de dados: os de HTTP usam supertest sobre `createApp()`
e os de servico substituem o repositorio. Testes de integracao com Postgres
entram quando houver mais modulos (usar uma base `igreja_test` dedicada).

## Notas

- `prisma/seed.ts` nao e verificado pelo `typecheck` (vive fora de `rootDir`).
- O hash de password do seed e provisorio; o algoritmo definitivo e escolhido
  no modulo de auth (fase 2).
- `/v1/churches` ainda nao exige autenticacao — ver o aviso em
  `src/modules/churches/churches.routes.ts`.
