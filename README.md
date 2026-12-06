# Igreja Sustentavel

Plataforma SaaS multi-igreja para gerar renda e gerir recursos. Monorepo com o
backend (fonte unica das regras de negocio) e os clientes que o consomem.

## Estado actual

| Peca                     | Estado                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `apps/backend`           | Express + Zod + Prisma + OpenAPI + Docker. Contas, catalogo, encomendas, pagamentos (NetShop), divisoes e liquidacoes |
| `packages/shared`        | Dinheiro (MZN), telefones +258, datas, paginacao, codigos de erro                                                     |
| `packages/api-client`    | Cliente tipado gerado do OpenAPI                                                                                      |
| `packages/config`        | tsconfig, ESLint e tokens de design partilhados                                                                       |
| `apps/frontend/platform` | Website publico e area do crente em Material Design 3: Next 16, Tailwind v4, pt/en. Catalogo, contas e pagamentos     |
| `apps/frontend/admin`    | Por criar (seccao 5 do guia de arquitectura)                                                                          |
| `apps/mobile`            | Por criar (seccao 7)                                                                                                  |

## Comecar

Requisitos: Node >= 24, pnpm 12, Docker.

```bash
pnpm install

# base de dados e cache (portas 5440 e 6390 para nao chocar com outros projectos)
pnpm docker:up

cp apps/backend/.env.example apps/backend/.env
# gerar segredos: openssl rand -base64 48

pnpm --filter backend prisma:migrate   # cria o esquema
pnpm --filter backend db:seed          # igreja, admin e membro de exemplo

pnpm dev                               # API em http://localhost:3333
pnpm dev:web                           # website em http://localhost:3010
```

Depois disto:

- Website: <http://localhost:3010> (ingles em <http://localhost:3010/en>)
- API: <http://localhost:3333/v1/churches>
- Documentacao: <http://localhost:3333/docs>
- Estado: <http://localhost:3333/health>

O catalogo (loja, eventos, cursos, conteudo), as contas e os pagamentos ja vem
da API. O que continua a viver em `apps/frontend/platform/src/config` e nos
ficheiros de traducao e o conteudo institucional: equipa, projectos, horarios e
textos de apresentacao.

## Comandos

| Comando                               | O que faz                                     |
| ------------------------------------- | --------------------------------------------- |
| `pnpm dev`                            | Backend em modo watch                         |
| `pnpm dev:web`                        | Website da igreja em modo watch               |
| `pnpm test`                           | Testes de todos os pacotes                    |
| `pnpm typecheck` / `pnpm lint`        | TypeScript e ESLint                           |
| `pnpm build`                          | Build de todos os pacotes                     |
| `pnpm gen:api`                        | Exporta o OpenAPI e regenera o cliente tipado |
| `pnpm db:migrate` / `pnpm db:studio`  | Migrations e explorador da base de dados      |
| `pnpm docker:up` / `pnpm docker:down` | Postgres + Redis locais                       |

Sempre que um contrato da API muda: `pnpm gen:api` e corrigir os erros de
compilacao que aparecerem nas apps. O CI deve correr isto e falhar se houver
diferencas por commitar.

## Estrutura

```
apps/
  backend/            Express 5 + Prisma 7 + Zod 4 (API)
  frontend/admin/     Next.js  - painel de gestao           (por criar)
  frontend/platform/  Next.js  - website + portal do crente
  mobile/             Expo     - app do crente              (por criar)
packages/
  api-client/         cliente TypeScript gerado do OpenAPI
  shared/             tipos, constantes e utilitarios de dominio
  config/             tsconfig, ESLint e tokens de design
docker/               compose de desenvolvimento e de producao
```

## Convencoes que valem para todo o projecto

- **Multi-tenant**: tudo o que pertence a uma igreja tem `churchId` e e filtrado
  por ele. Nenhuma query de modulo corre sem esse filtro.
- **Dinheiro**: nunca `Float`. Centavos em inteiro (`Int`) ou `Decimal(14,2)`.
  Formatacao em `@igreja/shared` (`formatMoney(150000)` -> `1.500,00 MT`).
- **Erros**: resposta unica `{ error: { code, message, details, requestId } }`.
  Lancar `AppError` (ou os atalhos de `src/lib/errors.ts`); o error handler trata.
- **Listas**: sempre `{ data, meta }` com `page`/`pageSize`.
- **Datas**: guardadas em UTC, apresentadas em `Africa/Maputo`.
- **Soft delete** em tudo o que tem valor historico ou financeiro (`deletedAt`).
- **Material Design 3** nos clientes: as cores sao geradas pelo algoritmo oficial
  a partir de duas sementes (ver `apps/frontend/platform/README.md`).
- **Permissoes**: o frontend esconde o que o papel nao permite; a decisao real
  e sempre do backend.

## Proximos passos

1. `apps/frontend/admin`: layout, login e protecao de rotas (seccao 5 do guia).
2. Webhooks por tratar: `refund.created`, `dispute.opened`,
   `subscription.renewed` (ver `revenue.gateway.ts`).
3. `apps/mobile` (seccao 7).

O plano completo esta em `docs/02_PROJECT_ARCHITECTURE_GUIDE.txt`.
