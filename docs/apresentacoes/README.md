# Apresentações

Cada apresentação existe em dois formatos:

- **`.pptx`** — abre no PowerPoint, no Canva ou no Google Slides, e é editável.
- **`.html`** — abre com duplo clique em qualquer browser, sem servidor e sem
  internet. Segue o tema claro ou escuro do sistema e imprime um ecrã por
  página.

O conteúdo é o mesmo. O PowerPoint usa Arial de propósito: o Roboto do website
não está instalado na maioria dos Windows e o PowerPoint substituiria a fonte,
desalinhando as caixas.

| Ficheiro                    | O que é                                                         |
| --------------------------- | --------------------------------------------------------------- |
| `perguntas-descoberta.html` | O guião de validação do problema aplicado ao projecto. 8 ecrãs. |
| `fontes-de-receita.html`    | As cinco formas de a igreja arrecadar, uma a uma. 9 ecrãs.      |

## perguntas-descoberta.html

Responde às perguntas do guião **«Perguntas que Ajudam a Descobrir Soluções
Reais»**, da Associação Empoderando Moçambique, aplicadas à Igreja Sustentável:
descobrir a dor, testar o dia-a-dia, medir o valor e confirmar o compromisso.

**Cada resposta vem etiquetada com o seu estatuto** — e é esse o ponto do
documento:

- **Facto** — verificável hoje (o que está construído, decisões já tomadas)
- **Hipótese** — a nossa aposta sobre a dor, ainda por provar
- **Por confirmar** — o que a conversa com a igreja tem de resolver

Não há entrevistas feitas. Apresentar isto como conclusões seria falhar o teste
que o próprio guião propõe: factos do passado valem mais do que promessas para
o futuro.

### Como usar

- Setas do teclado, clique nos botões ou deslize no telemóvel para navegar.
- `Cmd/Ctrl + P` imprime um ecrã por página, para levar em papel.
- Segue o tema claro ou escuro do sistema.

### Antes de apresentar

Trocar os valores de exemplo pelos reais: o nome da igreja-piloto, a data do
domingo em paralelo e o número de igrejas que já aceitaram.

## pontos-resolvidos.pptx

Relatório de entrega dos cinco pontos pedidos — doações e dízimos, artigos,
música com divisão para o cantor, encontros pagos e encontros gratuitos.

Cada ponto tem o seu ecrã com a mesma estrutura: **o que pediu** (citado),
**como funciona agora**, **a garantia** e **onde está** na API. O ecrã da
música leva o gráfico da divisão com valores reais.

Fecha com o que ainda falta, para ninguém contar com o que não existe.

## fontes-de-receita.html

Pega nas cinco fontes de receita — dízimos e ofertas, artigos, música com
divisão, encontros pagos e encontros gratuitos — e passa cada uma pelo mesmo
crivo: **o que já está construído**, **a pergunta que decide** se é real, e **o
que a mata**.

O ecrã da música mostra a divisão com números a sério (1.000,00 MT repartidos
em 70/25/5) porque é a fonte onde a plataforma passa a ter dois donos do mesmo
dinheiro — e onde um centavo perdido se nota.

Serve para a conversa com a igreja e, no caso da música, também para a conversa
com o cantor.

### Desenho

Usa o mesmo sistema do website: as cores Material Design 3 geradas pelo
algoritmo oficial a partir das sementes verde `#1F714C` e vermelho `#C2362B`
(ver `apps/frontend/platform/README.md`) e o Roboto Flex do próprio projecto.
Se as sementes mudarem, os valores em `:root` deste ficheiro têm de ser
actualizados à mão — o deck não passa pelo build do Next.
