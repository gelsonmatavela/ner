# Platform — website da igreja

Website público da igreja em **Material Design 3**: Next.js 16 (App Router),
Tailwind v4, next-intl (pt/en) e motion. Totalmente pré-renderizado — 44
páginas estáticas, sem chamadas a API no arranque.

```bash
pnpm --filter platform dev     # http://localhost:3010
pnpm --filter platform build
pnpm --filter platform theme   # regenera o esquema de cor
```

## Material Design 3

### Cor

As cores **não são escolhidas à mão**. `scripts/generate-theme.mts` corre o
algoritmo oficial da Google (`@material/material-color-utilities`, o mesmo HCT
do Material Theme Builder e do Android) sobre duas sementes:

| Semente   | Valor     | Papel                                   |
| --------- | --------- | --------------------------------------- |
| primária  | `#1F714C` | verde — navegação, superfícies, acções  |
| terciária | `#C2362B` | vermelho — destaques e chamadas a acção |

Daí saem as paletas tonais e os 37 papéis que o site usa (`primary`,
`on-primary`, `primary-container`, os cinco níveis de `surface-container`,
`outline`, …), em **claro e escuro**, já com os contrastes que a norma exige.
O resultado fica em `src/app/theme.css` — ficheiro gerado, não editar.

Para mudar a identidade da igreja basta trocar as sementes no script e correr
`pnpm theme`: o esquema inteiro, nos dois temas, é recalculado.

O vermelho entra como **terciária** e não como primária porque o M3 reserva o
papel `error` para o vermelho — assim as acções e os erros não se confundem.

### Os outros sistemas

Em `src/app/globals.css`, mapeados para utilidades do Tailwind:

- **Tipografia** — a escala completa do M3 (`text-display-large`,
  `text-headline-medium`, `text-title-large`, `text-body-medium`,
  `text-label-large`…), em Roboto Flex. Não há fonte de títulos separada: a
  hierarquia vem da escala.
- **Forma** — `rounded-xs` 4dp · `sm` 8 · `md` 12 · `lg` 16 · `xl` 28 · `full`.
  Substitui a escala do Tailwind de propósito.
- **Elevação** — `shadow-level1` a `shadow-level5`, com os valores da norma.
- **Camada de estado** — a utilidade `state-layer` sobrepõe a cor do conteúdo a
  8% (hover) ou 10% (foco/pressionado), em vez de trocar a cor de fundo.

### Componentes

`src/components/ui` implementa os componentes da norma usados pelo site:
botões (filled, tonal, elevated, outlined, text), icon button, FAB, cartões
(elevated, filled, outlined), chips, list item, divisória e progresso linear.
`src/components/layout` tem a _top app bar_ (que muda de `surface` para
`surface-container` ao rolar), o _navigation drawer_ modal, o menu de idioma e
o selector de tema.

### Tema claro e escuro

Segue a preferência do sistema. O selector na barra grava a escolha em
`localStorage` e um script inline no `<head>` aplica-a antes da primeira
pintura, para não haver um instante com o tema errado.

### Fotografias

Estão em `public/images/`, com nomes que descrevem o que mostram. Onde entra
cada uma:

| Imagem                     | Onde aparece                               |
| -------------------------- | ------------------------------------------ |
| `culto-congregacao.jpg`    | hero, 1.º slide                            |
| `maos-levantadas-luz.jpg`  | hero, 2.º slide                            |
| `maos-dadas-cruz.jpg`      | hero, 3.º slide                            |
| `templo-interior.jpg`      | secção «a nossa história» e contactos      |
| `louvor-crianca.jpg`       | cabeçalho de `/sobre`                      |
| `conferencia-multidao.jpg` | cabeçalho de `/eventos`                    |
| `palco-louvor.jpg`         | cabeçalho de `/conteudo` e o álbum na loja |
| `louvor-mulher.jpg`        | cabeçalho de `/cursos`                     |
| `multidao-maos-ceu.jpg`    | cabeçalho de `/loja`                       |
| `correntes-quebradas.jpg`  | cabeçalho de `/doar`                       |

Sobre a foto vai sempre um **véu de cor chapada** (`#0b1a12` a 62–66%), nunca
um gradiente: garante o contraste do texto branco venha a imagem clara ou
escura.

Onde ainda não há fotografia — produtos da loja, retratos da equipa — o espaço
é uma superfície M3 com um ícone (`MediaPlaceholder`). Para pôr uma imagem,
basta preencher o campo `image` na configuração correspondente.

**Duas notas antes de publicar:** as imagens actuais têm no máximo 736 px de
largura, o que é pouco para um hero a toda a largura num ecrã grande — convém
substituí-las por versões maiores. E `louvor-crianca.jpg` traz a marca de água
de um fotógrafo, o que indica obra de terceiros: confirme a licença antes de a
pôr online.

## Onde está o conteúdo

Duas camadas, como no website da Maisha:

| Camada                  | O que guarda                                   | Exemplo                             |
| ----------------------- | ---------------------------------------------- | ----------------------------------- |
| `src/config/*.ts`       | estrutura: ordem, ícones, datas, preços, links | `events.ts`, `church.ts`            |
| `messages/{pt,en}.json` | toda a prosa, incluindo textos alternativos    | `events.items.christmasNight.title` |

A ligação é sempre `t(\`items.${item.key}\`)`: a config dá a chave, o JSON dá o
texto. **Nenhum texto visível vive dentro de um componente.**

Todo o conteúdo actual é de **demonstração** (igreja, nomes, contactos, valores)
e está assinalado como tal nos comentários. Substituir antes de publicar.

Verificar que pt e en têm as mesmas chaves:

```bash
node -e "const a=require('./messages/pt.json'),b=require('./messages/en.json');\
const k=(o,p='')=>Object.entries(o).flatMap(([x,v])=>typeof v==='object'?k(v,p+x+'.'):[p+x]);\
const A=k(a),B=new Set(k(b));console.log(A.filter(x=>!B.has(x)).join('\n')||'ok')"
```

## Rotas

Português em `/`, inglês em `/en` (`localePrefix: "as-needed"`).

```
/                     página inicial
/sobre                história, valores, horários, ministérios, liderança
/eventos              lista de eventos
/eventos/[slug]       detalhe do evento (pré-renderizado por evento e idioma)
/conteudo             pregações e estudos, agrupados por série
/cursos               formação bíblica e cursos de ofício
/loja                 produtos, agrupados por categoria
/doar                 dízimos, ofertas, campanhas e métodos de pagamento
/contactos            morada, telefones, horários
```

`sitemap.xml` e `robots.txt` são gerados em `src/app/`, com alternativas de
idioma por URL.

## Notas de Next.js 16

Esta versão mudou convenções que valia a pena registar:

- O `middleware` passou a chamar-se **`proxy`** (`src/proxy.ts`).
- `cacheComponents` está ligado: `params` é sempre uma promessa e componentes de
  cliente que leem o caminho (header, selector de idioma) **têm de estar dentro
  de um `<Suspense>`** no layout, senão o build falha.
- `priority` no `next/image` foi depreciado — usar `loading="eager"` +
  `fetchPriority="high"`.
- `new Date()` sem argumentos durante o render faz o build falhar; por isso o
  ano do rodapé e o `lastModified` do sitemap são constantes.
- As animações usam `whileInView`: o conteúdo está no HTML (bom para SEO) mas só
  fica visível quando entra no ecrã.

## Quando o backend crescer

As páginas estão escritas para trocar a origem dos dados sem mexer na UI:

1. **Fase 5 (eventos)** — `src/config/events.ts` passa a vir de
   `GET /v1/churches/:id/events` pelo `@igreja/api-client`. O tipo `EventItem`
   deve espelhar o DTO da API.
2. **Fase 6 (conteúdo e cursos)** — idem para `sermons.ts` e `courses.ts`.
3. **Fase 7 (loja)** — `products.ts` e um carrinho a sério.
4. **Fase 3 (pagamentos)** — a página `/doar` ganha o checkout com M-Pesa e
   e-Mola em vez das instruções manuais.
5. **Multi-igreja** — as rotas passam a `/[igreja]/...` e os dados da igreja vêm
   de `GET /v1/churches/slug/:slug`, com `src/config/church.ts` como fallback.

O `formatMoney` já vem de `@igreja/shared`, partilhado com o backend.
