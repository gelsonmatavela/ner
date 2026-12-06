# Simulador *0001# e a dashboard de gestão

Documento para quem vai construir a dashboard (`apps/frontend/admin` ou a área
de gestão dentro da platform). Pode ser colado inteiro no Claude Code: a última
secção é o pedido pronto a usar.

O objectivo é que a dashboard mostre **exactamente** o que o simulador produz,
sem discrepâncias na apresentação do pitch.

---

## 1. O que é o simulador

Um telemóvel de teclas no ecrã que demonstra o USSD `*0001#` no pitch. Faz
parte da platform e regista os pagamentos **na API principal**, pelos mesmos
endpoints que o site usa. Não toca na base de dados directamente.

| Endereço (platform, porta 3010) | O que é                                     |
| ------------------------------- | ------------------------------------------- |
| `/simulador`                    | O telemóvel. Público. Instalável como PWA.  |
| `/simulador/painel`             | Painel provisório do simulador (com login). |
| `/simulador/entrar`             | Login desse painel.                         |
| `/api/simulador/*`              | Rotas internas do simulador (ver secção 5). |

Código:

```
apps/frontend/platform/
  src/simulador/            motor USSD, chamadas, sessões na API, estado local
    api.ts                  cliente da API (tesouraria + "Cliente USSD")
    ussd.ts                 menu *0001# (máquina de estados)
    chamadas.ts             chamadas de voz (deficiência visual)
    falas.ts                todos os textos que a voz diz
    carteiras.ts            PINs de teste -> carteira
    seed.ts                 tipos de trabalho e % do irmão
    store.ts                SMS, trabalhos, confirmações (.simulador/estado.json)
    acesso.ts               login do painel provisório
    paginas/*.html          telemóvel, painel e login (HTML puro)
    README.md               como usar
  src/app/[locale]/simulador/**   rotas que servem as páginas
  src/app/api/simulador/**        rotas JSON
  public/simulador/               app.js, app.css, instalar.js, manifest, ícones
  public/simulador/voz/           MP3 da voz gerada por IA (36 ficheiros)
  scripts/simulador-voz.mts       gera esses MP3 a partir de falas.ts
  public/simulador-sw.js          service worker (PWA)
```

Nenhum ficheiro existente da platform ou do backend foi alterado.

---

## 2. O que o simulador faz (o que a dashboard tem de saber mostrar)

Menu `*0001#`: **1 Dízimo · 2 Oferta · 3 Artigos · 4 Música · 5 Encontros · 6 Trabalhos**.

**Pagamento (todas as opções):**

1. Escolhe o valor ou o artigo.
2. **«Quer identificar-se? (opcional)»**: 1 escreve o nome, 2 fica anónimo.
3. **PIN**: o PIN só diz por que carteira sai o dinheiro. Não é uma conta.

| PIN    | Carteira | `method` na API |
| ------ | -------- | --------------- |
| `1234` | M-Pesa   | `MPESA`         |
| `2345` | M-Pesa   | `MPESA`         |
| `3456` | M-Pesa   | `MPESA`         |
| `4567` | e-Mola   | `EMOLA`         |
| `5678` | e-Mola   | `EMOLA`         |
| `6789` | mKesh    | `MKESH`         |

**Trabalhos (prestação de serviços):** a pessoa pede um serviço com preço fixo
→ entra na lista → o primeiro irmão disponível aceita (um trabalho de cada vez)
e recebe SMS de confirmação → o cliente confirma e paga → **75% para o irmão,
25% para a igreja**.

Para o pitch, a lista nunca fica vazia: se houver menos de 3 trabalhos abertos,
entram pedidos de clientes de exemplo; e quem abre «Os meus pedidos» sem nada
para pagar recebe um pedido já aceite por um irmão de exemplo. Os números
destes exemplos são aleatórios.

**Chamadas de voz (deficiência visual):** o telemóvel toca, uma voz gerada por
IA (MP3, em português) lê a mensagem, o texto aparece no ecrã, e a pessoa
responde com as teclas. Toca com **duplo clique no ecrã** (aleatória), com
«Ligar agora» no painel, ou à hora marcada. Três tipos:

- **Mensagem** (bom dia / boa tarde / boa noite conforme a hora de Maputo,
  uma palavra, boa semana, agradecimento): só se ouve e desliga sozinha.
- **Presença** (culto, reunião de oração, estudo bíblico, conferência, limpeza
  do bairro, ensaio do coro, visita aos doentes): o 1 confirma a presença.
- **Contribuição** (oferta para o templo 100 MT, dízimo do mês 500 MT, ajuda
  às famílias 50 MT): o 1 pede o PIN e o pagamento faz-se na chamada.

Todas as horas (relógio do telemóvel, painel, chamadas programadas,
saudações) usam `Africa/Maputo`, seja qual for o fuso do servidor.

**SMS:** recibos, confirmações e avisos dos trabalhos chegam à caixa de
mensagens do telemóvel simulado.

---

## 3. Como os pagamentos chegam ao backend

Tudo por `apps/frontend/platform/src/simulador/api.ts`:

| Passo                    | Endpoint                                         | Sessão         |
| ------------------------ | ------------------------------------------------ | -------------- |
| Dízimo / oferta          | `POST /v1/churches/:id/orders` (linha `donation`) | nenhuma        |
| Artigo, música, bilhete  | `POST /v1/churches/:id/orders` (`catalogItemId`)  | Cliente USSD   |
| Confirmar o pagamento    | `POST /v1/churches/:id/orders/:orderId/confirm`   | Tesouraria     |
| Trabalho pago            | `POST /beneficiaries` + `POST /catalog` (SERVICE) + order + confirm | Tesouraria / Cliente USSD |
| Ler para o painel        | `GET /v1/churches/:id/orders`                     | Tesouraria     |

- **Tesouraria:** `tesouraria@ner.co.mz`, a conta TREASURER do seed.
- **Cliente USSD:** `ussd@simulador.ner`, criada pelo simulador na primeira
  compra, porque o backend não aceita compras de catálogo anónimas.

**Como reconhecer um pagamento do simulador** (para filtrar ou etiquetar na
dashboard):

| Campo da encomenda     | Valor                                                       |
| ---------------------- | ----------------------------------------------------------- |
| `payment.providerRef`  | `<MPESA\|EMOLA\|MKESH>-SIM-XXXXXXXX` (contém sempre `-SIM-`) |
| `payment.method`       | `MPESA`, `EMOLA` ou `MKESH` (vem do PIN)                     |
| `buyerName`            | o nome escrito, **ou `null` = anónimo**                      |
| `buyerPhone`           | o número do telemóvel simulado (+258…)                       |
| `note`                 | `Simulador USSD *0001#`, `Trabalho T-n` ou `Chamada de voz: …` |
| `source`               | `DONATION`, `PRODUCT`, `DIGITAL`, `EVENT_TICKET`, `SERVICE`  |
| `items[].splits`       | a divisão já calculada pelo backend                          |

Um trabalho pago aparece como `source: SERVICE`, com um item chamado
`<Tipo> (T-n)` e a divisão `Irmão <telefone> 75%` / `Igreja 25%`. O irmão é um
beneficiário `PARTNER` com `payoutPhone` = o número dele.

---

## 4. O que a dashboard deve mostrar (o que o painel do simulador já mostra)

O painel provisório (`/simulador/painel`) é a referência. A dashboard real deve
mostrar pelo menos isto, com os mesmos nomes:

1. **Recebido** (total confirmado) e **total por carteira**: M-Pesa, e-Mola, mKesh.
2. **Pagamentos**: quando · **carteira** · **quem pagou** (nome ou «Anónimo») ·
   o quê (e o tipo) · divisão · valor. Nos encontros, o nome serve para confirmar
   quem pagou a entrada.
3. **Para quem foi o dinheiro**: soma das `splits` por beneficiário (Igreja,
   Coro NER, irmãos…).
4. **Trabalhos**: código, serviço, cliente, irmão, estado (À espera / Aceite /
   Pago), preço.
5. **Chamadas de voz**: lista das ocasiões com «Ligar agora», e as **presenças
   confirmadas**.

Itens 1 a 3 vêm do backend (`/orders`, `/revenue/summary`,
`/beneficiaries/:id/balance`). Itens 4 e 5 ainda só existem no simulador
(secção 5).

Etiquetas usadas no simulador (para não haver duas versões):

| Valor da API   | Texto            |
| -------------- | ---------------- |
| `MPESA`        | M-Pesa           |
| `EMOLA`        | e-Mola           |
| `MKESH`        | mKesh            |
| `DONATION`     | Dízimo / oferta  |
| `PRODUCT`      | Artigo           |
| `DIGITAL`      | Música           |
| `EVENT_TICKET` | Encontro         |
| `SERVICE`      | Trabalho         |
| `buyerName` nulo | Anónimo        |

---

## 5. Dados que ainda não estão no backend

Trabalhos, SMS, chamadas e confirmações de presença vivem só no simulador
(`.simulador/estado.json`). A dashboard pode lê-los de:

`GET /api/simulador/painel` (platform, precisa do cookie do login do painel)

```jsonc
{
  "totalCents": 390000,
  "porMeio": { "MPESA": 160000, "EMOLA": 50000, "MKESH": 180000 },
  "paraQuem": [{ "nome": "Igreja", "cents": 120000 }],
  "pagamentos": [{
    "referencia": "ORD-2026-16CA9E", "quando": "2026-12-06T10:00:00.000Z",
    "quem": "Maria Sitoe",            // null = anónimo
    "oque": "Oferta", "tipo": "DONATION", "meio": "EMOLA",
    "valorCents": 15000,
    "divisao": [{ "beneficiaryName": "Igreja", "basisPoints": 10000, "amountCents": 15000 }]
  }],
  "trabalhos": [{
    "codigo": "T-1", "tipo": "Electricidade", "precoCents": 80000,
    "cliente": "841000001", "irmao": "851000002",
    "estado": "PAGO",                 // ABERTO | ACEITE | PAGO
    "pedidoEm": "…", "aceiteEm": "…", "pagoEm": "…", "referencia": "ORD-…"
  }],
  "pctIrmao": 75,
  "chamadas": [{ "id": "culto-domingo", "titulo": "Culto de domingo", "hora": "08:00" }],
  "confirmacoes": [{ "chamadaId": "culto-domingo", "titulo": "Culto de domingo", "telefone": "841000001", "em": "…" }],
  "online": ["841000001"]
}
```

`POST /api/simulador/chamadas/ligar` com `{ "chamadaId": "culto-domingo", "para": "841000001" }`
(`para` vazio = todos os telemóveis abertos) faz tocar uma chamada.

**Quando o backend tiver estes módulos** (Trabalhos, Notificações/SMS,
Chamadas), o simulador passa a usá-los e o `estado.json` deixa de existir. Até
lá, não duplicar estes dados noutro sítio.

---

## 6. Pontos a acertar no backend (encontrados ao integrar)

1. **`requireRole` usa o slug do URL.** Com `/v1/churches/ner/...` a tesouraria
   recebe 403 «Nao pertence a esta igreja», porque a membership é procurada com
   o slug em vez do id (`req.churchId`). O simulador contorna isto usando o id
   (`GET /v1/churches/slug/ner`). Sugestão: no middleware, usar
   `req.churchId ?? req.params.churchId`.
2. **Divisão da música.** O pitch diz **70% cantor, 25% igreja, 5% plataforma**.
   O seed tem o «Álbum do coro» com **70% coro / 30% igreja** e não existe
   beneficiário `PLATFORM`. Decidir qual vale e alinhar o seed (o simulador usa
   o que estiver no catálogo).
3. **Descrição sem acento.** As doações chegam como `Dizimo`; o painel do
   simulador corrige para «Dízimo» na apresentação.
4. **Trabalhos, SMS e chamadas** não existem no backend (secção 5).
5. **Login do painel provisório** é fixo (`acesso.ts`). Quando a dashboard
   existir, o painel do simulador deve passar a usar o login real (TREASURER
   ou CHURCH_ADMIN) e as credenciais fixas saem.

---

## 7. Regras para não partir o simulador

- Não mudar o formato de `providerRef` nem os valores de `method`.
- Manter `buyerName` opcional nas encomendas (anónimo = `null`).
- Manter as contas do seed `tesouraria@ner.co.mz` (TREASURER) e a igreja `ner`,
  ou actualizar as variáveis `SIMULADOR_*` (ver `src/simulador/api.ts`).
- Manter públicos `GET /churches/slug/:slug` e `GET /churches/:id/catalog`.
- Depois de mudar um texto em `falas.ts`, gerar a voz outra vez
  (`pnpm --filter platform exec tsx scripts/simulador-voz.mts --forcar`,
  precisa de `pip install edge-tts`).
- Correr `pnpm --filter platform build` depois de mexer na platform: as rotas
  `/simulador` e `/api/simulador/*` têm de aparecer no output.

---

## 8. Pedido pronto para o Claude Code

> Lê `docs/SIMULADOR-E-DASHBOARD.md` e `apps/frontend/platform/src/simulador/README.md`.
> Constrói a dashboard de gestão da igreja (área para TREASURER e
> CHURCH_ADMIN), seguindo o `CLAUDE.md` do projecto (Material Design 3,
> português, centavos, Africa/Maputo, `cacheComponents`).
>
> A dashboard tem de mostrar os pagamentos feitos pelo simulador `*0001#`
> exactamente como descrito na secção 4: total recebido, total por carteira
> (M-Pesa, e-Mola, mKesh), lista de pagamentos com carteira e «quem pagou»
> (nome ou Anónimo), divisão por beneficiário, trabalhos e chamadas de voz com
> presenças confirmadas. Usa as etiquetas da tabela da secção 4.
>
> Os dados de dinheiro vêm do backend (`/orders`, `/revenue/summary`,
> `/beneficiaries`). Trabalhos, chamadas e confirmações vêm de
> `GET /api/simulador/painel` até o backend ter esses módulos.
>
> Não alteres `src/simulador/**`, `src/app/api/simulador/**`,
> `src/app/[locale]/simulador/**` nem `public/simulador/**` sem respeitar a
> secção 7. Corrige o ponto 1 da secção 6 (`requireRole`) com um teste.
> Antes de terminar, corre `pnpm typecheck`, `pnpm lint`,
> `pnpm --filter backend test` e `pnpm --filter platform build`, e testa no
> navegador: um dízimo anónimo e uma oferta com nome feitos em `/simulador`
> têm de aparecer na dashboard com a carteira certa.
