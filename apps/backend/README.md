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

## Como a igreja arrecada dinheiro

Todas as fontes de receita passam pelo mesmo caminho, para as contas ficarem
num sitio so:

```
CatalogItem (o que se oferece)  ->  Order + OrderItem (quem levou)
     |                                        |
  SplitRule (quem recebe o que)      OrderItemSplit (quanto coube a cada um,
                                     congelado no momento da venda)
                                              |
Payment (como o dinheiro entrou)  ->  LedgerEntry (credito por beneficiario)
                                              |
                                      Payout (liquidacao em lote)
```

| Fonte              | Como entra                                                               |
| ------------------ | ------------------------------------------------------------------------ |
| Dizimo e oferta    | linha de doacao com valor livre, 100% para a igreja                      |
| Campanha           | doacao ligada a uma `Campaign` com meta                                  |
| Artigos            | `CatalogItem` com `stock`; baixa so quando o dinheiro entra              |
| Musica             | `CatalogItem` com `SplitRule`: ex. 70% cantor, 25% igreja, 5% plataforma |
| Cultos e encontros | `CatalogItem` com bilhete; `priceCents: 0` = entrada livre               |
| Cursos             | igual aos bilhetes, com inscricao                                        |

### As tres regras que o codigo faz cumprir

**1. O preco vem do catalogo, nunca do cliente.** Quem faz o pedido diz o que
quer e quantos; o valor e lido do `CatalogItem`. Um cliente que envie
`priceCents: 1` recebe na mesma a conta certa.

**2. As parcelas somam exactamente o total.** `splitAmount` (em
`@igreja/shared`) usa pontos base inteiros e o metodo do maior resto: 333,33 MT
divididos em 70/30 dao 233,33 + 100,00, nunca 233,33 + 99,99. Ha um teste que
verifica a soma em todos os valores de 1 a 2000 centavos.

**3. Confirmar duas vezes nao cria dinheiro.** `LedgerEntry.orderItemSplitId` e
uma coluna UNICA: a idempotencia nao depende de o codigo se lembrar, esta no
esquema. Repetir `POST /orders/:id/confirm` com o mesmo `providerRef` devolve o
mesmo resultado sem creditar outra vez; com um `providerRef` diferente numa
encomenda ja paga, responde 409.

Outras decisoes que valem a pena saber:

- A divisao usada fica **gravada na venda**. Mudar a percentagem do cantor
  amanha nao reescreve o que ja foi vendido.
- **Nao existe campo "saldo".** O saldo de um beneficiario e sempre somado da
  razao (creditos menos debitos), para nao haver duas versoes da verdade.
- Uma encomenda **gratuita nao gera pagamento**: nasce confirmada e fica so o
  registo de quem se inscreveu.

### Exemplo: vender um album com divisao

```bash
BASE=http://localhost:3333/v1/churches/$CHURCH_ID

# 1. registar o cantor como beneficiario
curl -s -X POST $BASE/beneficiaries -H 'Content-Type: application/json' \
  -d '{"kind":"ARTIST","name":"Coro NER","payoutPhone":"+258841234567"}'

# 2. por o album no catalogo, 70% para o cantor e 30% para a igreja
curl -s -X POST $BASE/catalog -H 'Content-Type: application/json' -d '{
  "source":"DIGITAL","slug":"album-ner","name":"Album NER",
  "priceCents":100000,
  "splits":[{"beneficiaryId":"<cantor>","basisPoints":7000},
            {"beneficiaryId":"<igreja>","basisPoints":3000}]}'

# 3. alguem compra
curl -s -X POST $BASE/orders -H 'Content-Type: application/json' \
  -d '{"lines":[{"catalogItemId":"<album>","quantity":1}],"method":"MPESA","buyerPhone":"+258851234567"}'

# 4a. pagar pela gateway -- o cliente recebe o pedido no telemovel
curl -s -X POST $BASE/orders/<id>/checkout -H 'Content-Type: application/json' \
  -d '{"method":"MPESA","payerPhone":"+258851234567"}'

# 4b. ou confirmar a mao, com o codigo do M-Pesa (repetir e seguro)
curl -s -X POST $BASE/orders/<id>/confirm -H 'Content-Type: application/json' \
  -d '{"providerRef":"MP240912.1430.A12345"}'

# 5. quanto e que o cantor tem a receber
curl -s $BASE/beneficiaries/<cantor>/balance

# 6. pagar-lhe a parte dele, para o M-Pesa registado
curl -s -X POST $BASE/payouts -H 'Content-Type: application/json' \
  -d '{"beneficiaryId":"<cantor>","method":"MPESA"}'
```

## Pagamentos: a gateway NetShop

O dinheiro entra por duas vias, e ambas acabam no mesmo sitio (a razao):

1. **Gateway** (`POST .../orders/:id/checkout`) — M-Pesa, e-Mola, mKesh e
   Visa/Mastercard, pelo [NetShop](https://www.netshop.co.mz).
2. **Manual** (`POST .../orders/:id/confirm`) — o tesoureiro regista o
   comprovativo de uma transferencia ou do numerario recolhido no culto.

### A API do NetShop e 100% LIVE

Nao ha sandbox, nao ha subdominio de testes, nao ha chaves de brincar. Com
`NETSHOP_API_KEY` preenchida, **uma chamada feita a partir da sua maquina move
dinheiro real**. Em desenvolvimento, deixe as credenciais em branco: a
aplicacao arranca na mesma e so o caminho manual fica disponivel.

Antes de abrir os pagamentos ao publico:

```bash
curl -s http://localhost:3333/v1/integrations/netshop/health
# { "configured": true, "reachable": true, "canonicalHost": true, ... }
```

`canonicalHost: false` significa que a `NETSHOP_BASE_URL` esta errada — o unico
dominio valido e `https://www.netshop.co.mz/api/v1`, sem subdominios.

### Como um pagamento chega ao fim

```
POST /checkout ──> NetShop cria a cobranca
                        │
       ┌────────────────┼────────────────┐
       │                │                │
   resposta         webhook          GET /payment
   sincrona     charge.paid           (polling)
       │                │                │
       └────────────────┴────────────────┘
                        │
                 settleCharge()  ← o unico caminho
                        │
           razao creditada UMA vez (ledger_entries.orderItemSplitId e UNICO)
```

Os tres caminhos entram pela mesma funcao, e a actualizacao e condicionada ao
estado anterior: **quem apanhar a transicao e que credita**. O webhook e o
polling do browser chegam quase sempre ao mesmo tempo; sem isto, a encomenda
seria creditada duas vezes.

- **Idempotencia por tentativa.** A chave enviada ao NetShop e derivada de
  `(paymentId, attemptCount)`. Duplo clique reaproveita a cobranca; tentar de
  novo depois de falhar cria uma cobranca nova — senao quem erra o PIN ficava
  preso a resposta falhada para sempre.
- **O valor confirmado tem de bater certo.** Se a gateway confirmar um valor
  diferente do pedido, **nao se credita nada** e fica registado para a
  tesouraria verificar. Creditar o valor errado em silencio e pior do que nao
  creditar.
- **Cartao vs carteira.** O cartao devolve `checkoutUrl` (pagina segura do
  NetShop, o numero nunca passa por nos); as carteiras confirmam no telemovel.
- **Webhook assinado.** `POST /v1/webhooks/netshop` valida o header
  `X-NetShop-Signature` (HMAC-SHA256) sobre o **corpo cru** — montado em
  `app.ts` com `express.raw` antes do parser de JSON, porque um corpo
  reserializado nao reproduz os bytes assinados.

### Unidade do campo `amount`

A documentacao do NetShop nunca declara a unidade. A tabela de minimos
("M-Pesa: 10 MT") so fecha se for o **metical inteiro**, e e isso que
assumimos. Guardamos centavos, por isso `toGatewayAmount()` divide por 100 e
**recusa valores com centavos** em vez de arredondar — arredondar faria o
cliente pagar um valor diferente do que viu no ecra.

Se o NetShop confirmar que espera centavos, mude `NETSHOP_AMOUNT_UNIT=cent`;
nao ha mais nenhum sitio no codigo a corrigir. Enquanto a assuncao estiver
errada, a verificacao de valor impede qualquer credito — falha ruidosa em vez
de contas erradas em silencio.

### Liquidacoes (payouts)

`POST .../payouts` envia dinheiro da carteira NetShop da igreja para o M-Pesa
ou e-Mola do beneficiario. O saldo e somado da razao no momento do pedido e
liquidar mais do que entrou e recusado. Quando a gateway confirma, a razao
recebe um **debito unico** — `ledger_entries.payoutId` e UNIQUE, por isso um
callback repetido nao debita duas vezes.

Nota da documentacao: payouts B2C por API estao disponiveis apenas a contas
autorizadas; os restantes merchants pedem o saque pelo painel.

### O que falta nesta parte

- **Reembolsos**: o cliente da gateway ja tem `createRefund()` e `splitAmount`
  divide valores negativos de forma simetrica, mas falta o endpoint que estorna
  a razao.
- **Checkout transparente de cartao** (campos seguros no nosso site): hoje
  usamos a pagina hospedada do NetShop.
- **Subscricoes** (`/subscriptions`): dizimo por debito directo em cartao.
  A gateway suporta; nos ainda nao.
- **`dispute.opened`**: o evento chega e e aceite, mas ainda nao e tratado.

## Estrutura

```
prisma/
  schema.prisma          modelos, enums e indices
  migrations/            historico de migrations
  seed.ts                dados minimos de desenvolvimento
src/
  config/env.ts          variaveis de ambiente validadas com Zod (falha no arranque)
  lib/                   logger (pino), prisma, erros da aplicacao
    netshop.ts           cliente da gateway -- so fala com a API, nao toca na BD
  http/
    app.ts               montagem do Express e ordem dos middlewares
    routes.ts            mapa de rotas (/health, /v1/*)
    handler.ts           route() -- validacao Zod + resposta tipada
    schemas.ts           blocos reutilizados (paginacao, erros, ids)
    middlewares/         log, rate limit, 404, error handler
  modules/<modulo>/      routes -> controller -> service -> repository
    revenue.gateway.ts   ponte entre as encomendas e o NetShop (liquidacao)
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
