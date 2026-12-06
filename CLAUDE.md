# Guia para o Claude Code

Plataforma SaaS multi-igreja (Igreja NER, Beira). O backend e a fonte unica das
regras de negocio; os clientes web consomem-no.

A arquitectura a fundo esta em `docs/02_PROJECT_ARCHITECTURE_GUIDE.txt`. Este
ficheiro e o resumo operacional: o que correr, onde mexer e as armadilhas que ja
custaram tempo.

## Estrutura

```
apps/backend/            Express 5 + Prisma 7 + Zod 4 + OpenAPI
apps/frontend/platform/  Next 16 (App Router) -- website publico + area do crente
apps/frontend/admin/     Next 16 (App Router) -- painel de gestao (so pt)
apps/mobile/             por criar
packages/shared/         dinheiro (MZN), telefones +258, datas, codigos de erro
packages/api-client/     cliente tipado gerado do OpenAPI
packages/config/         tsconfig, ESLint e tokens de design partilhados
```

## Comandos

```bash
pnpm docker:up                      # postgres (5440) e redis (6390)
pnpm dev                            # backend  -> :3333  (docs em /docs)
pnpm dev:web                        # platform -> :3010
pnpm dev:admin                      # admin    -> :3020

pnpm typecheck && pnpm lint         # em todo o monorepo
pnpm --filter backend test          # vitest
pnpm --filter platform build        # o build apanha erros que o dev nao apanha
pnpm format                         # prettier

pnpm --filter backend prisma:migrate
pnpm --filter backend db:seed
pnpm gen:api                        # OpenAPI -> packages/api-client
```

As portas 5440/6390 sao propositadamente fora das normais, para conviverem com
outros projectos na mesma maquina.

## Convencoes

- **Comentarios e nomes em portugues**, sem acentos no codigo (as mensagens de
  UI em `messages/*.json` levam acentos). Variaveis locais em portugues:
  `itens`, `caminho`, `terminou`, `tentativas`.
- Comentarios explicam **porque**, nao o que. Se o codigo e obvio, nao se
  comenta. Veja `revenue.schemas.ts` ou `payment-flow.tsx` para o tom.
- Material Design 3 na platform: usar os tokens (`bg-surface`,
  `text-on-surface-variant`, `text-body-large`), nunca cores cruas.
- Dinheiro em **centavos** (`totalCents`), formatado por `formatMoney` do
  `@igreja/shared`.
- Datas de eventos em `Africa/Maputo` fixo -- a hora do culto e a hora local da
  Beira, nao a do telemovel de quem ve.

## Armadilhas

**1. Express 5 reconstroi `req.params` em cada camada.**
Um middleware montado com `router.use('/x/:id', mw)` que escreva em
`req.params.id` ve essa escrita **descartada** antes de o controller correr. E
por isso que `resolveChurch` guarda o id em `req.churchId` (propriedade do
pedido, nao da camada) e o `parseRequest` em `http/handler.ts` o sobrepoe aos
params antes de validar. Nao tente "simplificar" isto de volta para
`req.params`: o catalogo volta a devolver 0 artigos sem erro nenhum.

**2. `cacheComponents` esta ligado no Next 16 (platform).**
Tudo o que depende do pedido -- `await params`, cookies, `fetch` sem cache --
tem de viver dentro de uma fronteira `<Suspense>`, senao a rota deixa de poder
ser pre-renderizada e o **build falha** (nao o `dev`). Por isso as paginas
`[slug]` passam a promessa dos params por abrir ao componente suspenso, em vez
de lhe fazerem `await` por fora. **Corra sempre `pnpm --filter platform build`
antes de dar trabalho por terminado.**

**3. O catalogo degrada de duas maneiras, de proposito.**
`listCatalogSafe()` engole qualquer falha e mostra a seccao vazia (a morada e os
horarios dos cultos sobrevivem a uma paragem do backend). `getCatalogItem()` so
engole o 404 -- um 500 derruba a rota, porque fingir "nao encontrado" perante
uma avaria esconde-a.

**4. O `.env` so e lido no arranque.**
O `tsx watch` vigia os `.ts` importados, nao o `.env`. Depois de o editar, toque
num ficheiro de codigo (ou reinicie) ou a API continua com a configuracao velha
-- sem dar erro, apenas a comportar-se como se nada estivesse configurado.

## Terapia (dados sensiveis)

O modulo `therapy` guarda a coisa mais sensivel do sistema: porque e que alguem
pediu ajuda. Tres regras que o codigo faz cumprir e que nao sao obvias a ler
uma rota isolada:

1. **O motivo e de duas pessoas** -- o paciente e o psicologo que o atende. Um
   `CHURCH_ADMIN` gere a seccao mas **nao le consultas**: ser administrador da
   igreja nao e autorizacao clinica. Quem nao e um dos dois recebe **404 e nao
   403** -- responder "existe, mas nao e sua" ja confirmava que aquela pessoa
   anda em consultas.
2. **As notas clinicas nunca saem para o paciente.** Nao ha um unico DTO que as
   leve; so `getClinicalNotes`, que exige ser o psicologo atribuido.
3. **A fila de urgencias nao mostra o motivo** nem o apelido -- so o primeiro
   nome e ha quanto tempo espera. Quem aceita passa a ler o pedido inteiro.

Mais duas coisas a nao desfazer sem querer:

- **A urgencia e atribuida por `updateMany` condicional** (`claimUrgent`), nao
  por ler-e-depois-escrever. E o que garante que dois voluntarios a carregar em
  "aceitar" no mesmo instante nao ficam os dois com o caso.
- **`THERAPIST` partilha o nivel do `MEMBER`** no `ROLE_RANK`. Se tivesse um
  nivel proprio acima, qualquer `CHURCH_ADMIN` passaria no teste
  `hasAtLeastRole('THERAPIST')` e leria consultas. O direito de atender vem de
  haver um `TherapistProfile` ACTIVE, nunca do papel.

O aviso de que **isto nao e um servico de emergencia** aparece duas vezes na
pagina publica, de proposito: quem chega em crise nao le a pagina toda, le o
que esta onde carrega. Os psicologos sao voluntarios e podem demorar -- deixar
essa ambiguidade de pe seria o erro mais caro desta funcionalidade.

**Preco.** Cada psicologo tem o seu (`priceCents` no perfil); zero = voluntario
que nao cobra. Uma consulta paga gera uma `Order` com `source: SERVICE` atraves
de `createServiceOrder`, e segue pelo ecra de pagamento que ja existia -- em vez
de abrir um segundo caminho para o dinheiro entrar. **O preco vem sempre do
perfil, nunca do formulario**, tal como no catalogo. Uma **urgencia nao cobra
nada**, mesmo quando o psicologo cobra: quem esta em crise nao passa por caixa.

**Area de quem atende.** `/psicologo`, pelo MESMO login do resto do site --
nao ha segunda plataforma nem segunda palavra-passe. Quem tem papel
`THERAPIST` e mandado para la ao entrar (ver `loginAction`), mas so quando nao
pediu outro destino: quem clicou em "entrar para marcar" tem de voltar para
onde estava.

**Video (Jitsi).** Auto-alojado, no perfil `video` do compose:

```bash
docker compose -f docker/docker-compose.yml --profile video up -d
# e NEXT_PUBLIC_JITSI_URL no .env.local da platform
```

O **nome da sala e a unica fechadura** -- o Jitsi deixa entrar quem o souber.
Dai os 32 hex de entropia, a sala so ser revelada dez minutos antes da hora e
ser apagada no fim. Sem `NEXT_PUBLIC_JITSI_URL` definido a pagina diz que o
video nao esta disponivel, em vez de mostrar um ecra preto.

## NetShop (gateway de pagamentos)

**A API e 100% LIVE. Nao existe sandbox nem subdominio de testes.** Com
`NETSHOP_API_KEY` preenchida, qualquer pagamento disparado desta maquina move
dinheiro real. Para testar fluxos sem pagar, deixe as credenciais vazias: o
`isConfigured()` detecta-o e a UI cai na confirmacao manual.

- As tres credenciais (`API_KEY`, `WALLET_ID`, `WEBHOOK_SECRET`) andam juntas --
  meia configuracao faz a API recusar-se a arrancar, de proposito.
- Diagnostico: `GET /v1/integrations/netshop/health` deve dar
  `canonicalHost: true`.
- Webhook: `POST /v1/webhooks/netshop`, assinatura HMAC-SHA256 sobre o corpo
  **cru** (por isso o `express.raw()` so neste caminho, em `http/app.ts`).
  Eventos tratados: `charge.paid|failed|pending`, `payout.completed|failed`.
  `refund.created`, `dispute.opened` e `subscription.renewed` ainda nao.
- Em desenvolvimento o webhook precisa de um tunel
  (`cloudflared tunnel --url http://localhost:3333`), porque o NetShop nao
  alcanca `localhost`.

**Por confirmar:** `NETSHOP_AMOUNT_UNIT=metical` e uma **deducao**, nao um facto
documentado -- a tabela de minimos ("M-Pesa: 10 MT") so fecha assim. Se o
NetShop confirmar que espera centavos, mude para `cent` e nao ha mais nada a
corrigir no codigo. Confirme o valor debitado no primeiro pagamento real.

## Estado actual

**Backend** -- igrejas, contas e sessoes, catalogo, encomendas, pagamentos pela
gateway NetShop, divisoes por beneficiario, liquidacoes e a seccao de terapia
(psicologos, marcacoes com pagamento e fila de urgencias). 158 testes passam.

**Platform** -- website publico (inicio, sobre, eventos, loja, cursos, conteudo,
doar, terapia) em pt/en, mais entrar, criar conta, area da conta, detalhe de
cada artigo do catalogo e ecra de pagamento. Catalogo vindo da base de dados,
com stock e lugares reais.

**Admin** -- painel em `:3020`, so pt, sobre as rotas que o backend ja expoe:
resumo (receita por fonte e por beneficiario, encomendas recentes, estado da
gateway), encomendas com filtros e confirmacao manual, catalogo, beneficiarios
com saldos, liquidacoes e a seccao de terapia. Papel minimo para entrar:
`TREASURER`; a terapia exige `CHURCH_ADMIN`.

Tres coisas a saber antes de lhe mexer (o resto esta em
`apps/frontend/admin/README.md`):

- **`cacheComponents` esta DESLIGADO** aqui, ao contrario da Platform. Nenhuma
  rota do painel pode ser pre-renderizada, por isso a armadilha nº 2 nao se
  aplica -- mas tambem nao se ganha nada em liga-lo.
- **Os cookies tem nomes proprios** (`ner_admin_sessao`). Em desenvolvimento a
  Platform (3010) e o painel (3020) partilham `localhost`, e os cookies nao se
  isolam por porta: com nomes iguais, entrar num lado fechava a sessao do outro.
- **Icones nao atravessam a fronteira servidor/cliente.** O layout filtra o
  menu pelo papel e passa so os `href`; e o componente de cliente que vai
  buscar o icone a `config/navigation.ts`. Passar os itens inteiros devolve 500.

**A seguir**

1. Backend: `?status=` na listagem de psicologos (sem isso o painel nao tem fila
   de aprovacao, so aprovacao por id), pesquisa de utilizadores e
   `PATCH /churches/:id` (Configuracoes e so de leitura). Faltam ainda os
   eventos de webhook por tratar.
2. Admin: membros, eventos e conteudo -- quando existirem no backend. E ai que
   o `MIN_ROLE` desce de `TREASURER` e a guarda passa a ser por seccao.
3. `apps/mobile` (seccao 7).
