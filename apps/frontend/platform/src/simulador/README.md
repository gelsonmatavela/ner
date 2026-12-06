# Simulador *0001#

Telemóvel de teclas para demonstrar o USSD da Igreja Sustentável. Faz parte
do site (`apps/frontend/platform`) e regista os pagamentos na API principal.

| Endereço              | O que é                                   |
| --------------------- | ----------------------------------------- |
| `/simulador`          | Telemóvel. Público.                       |
| `/simulador/painel`   | Painel. Pede login.                       |
| `/simulador/entrar`   | Login do painel.                          |

## Acessos de teste

Só para demonstração. Em servidor, trocar com as variáveis de ambiente
`SIMULADOR_EMAIL`, `SIMULADOR_SENHA` e `SIMULADOR_SEGREDO`.

**Painel**

- Email: `painel@simulador.ner`
- Senha: `Ner*0001#Demo`

**PINs** (só dizem por que carteira sai o dinheiro; não são contas)

| PIN    | Carteira |
| ------ | -------- |
| `1234` | M-Pesa   |
| `2345` | M-Pesa   |
| `3456` | M-Pesa   |
| `4567` | e-Mola   |
| `5678` | e-Mola   |
| `6789` | mKesh    |

Mudam-se em `carteiras.ts`. Antes do PIN, a pessoa pode identificar-se com o
nome (opcional): o painel mostra o nome, ou «Anónimo».

## Chamadas de voz

As ocasiões e os textos estão em `chamadas.ts`. Há três maneiras de tocar:

- **Duplo clique no ecrã do telemóvel**: uma chamada aleatória, já. É a forma
  mais rápida durante o pitch.
- **«Ligar agora»** no painel.
- **À hora marcada** (as que têm `hora`), com 15 minutos de janela.

Atender: tecla verde ou Enter. Depois, 1 confirma e 2 repete. Nas chamadas de
contribuição (oferta para o templo, dízimo do mês, ajuda às famílias), o 1
pede o PIN e o pagamento faz-se ali, sem menu USSD.

As mensagens de carinho (bom dia, uma palavra, boa semana…) só se ouvem e a
chamada desliga sozinha. A voz é gerada por IA e fica em
`public/simulador/voz/` (ver o `LEIA-ME.txt` dessa pasta para gerar de novo).

## Trabalhos no pitch

A lista de trabalhos tem sempre pelo menos 3 pedidos abertos, e «Os meus
pedidos» tem sempre um pedido aceite pronto a pagar (exemplos gerados na hora).

## Ligação ao backend

O simulador usa só a API, com duas sessões (ver `api.ts`):

- **Tesouraria** (`tesouraria@ner.co.mz`, conta do seed do backend): confirma
  pagamentos, cria os itens dos trabalhos e lê as encomendas para o painel.
- **Cliente USSD** (`ussd@simulador.ner`, criada na primeira compra): compra
  artigos, música e bilhetes, porque o backend não os aceita anónimos.

Artigos, música e encontros vêm do catálogo real da igreja `ner`.

## Outros valores

- Trabalhos: o irmão recebe 75% (`SIMULADOR_PCT_IRMAO`). Tipos e preços em
  `seed.ts`.
- SMS, trabalhos e confirmações ficam em `.simulador/estado.json` (fora do git).
- Documento para quem faz a dashboard: `docs/SIMULADOR-E-DASHBOARD.md`.
