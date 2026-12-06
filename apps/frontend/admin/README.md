# Admin — painel de gestão

Painel interno da igreja: receitas, encomendas, catálogo, beneficiários,
liquidações e a secção de terapia. Next.js 16 (App Router), Tailwind v4 e o
mesmo esquema Material Design 3 da Platform.

```bash
pnpm --filter admin dev       # http://localhost:3020
pnpm --filter admin build
pnpm --filter admin typecheck
```

Precisa do backend a correr (`pnpm dev`, porta 3333). Em desenvolvimento entra
com qualquer conta do seed que tenha papel de tesouraria ou acima:

```
tesouraria@ner.co.mz   TREASURER
admin@ner.co.mz        CHURCH_ADMIN (vê também a secção de terapia)
palavra-passe: ner-desenvolvimento-2026
```

## Decisões que não são óbvias

**Só português.** A Platform é pt/en porque recebe visitantes; o painel é usado
por meia dúzia de pessoas na Beira. Sem `next-intl`, as rotas não levam
segmento de idioma (`/encomendas`, não `/pt/encomendas`).

**`cacheComponents` desligado**, ao contrário da Platform. Nenhuma rota daqui
pode ser pré-renderizada — todas dependem da sessão e nenhuma pode mostrar
números velhos. Ligá-lo só obrigaria a embrulhar cada página num `<Suspense>`
para contornar um cache que nunca se usaria.

**Sem shadcn/ui, TanStack Query ou Recharts**, apesar de a secção 5 do guia de
arquitectura os sugerir. Os componentes são escritos à mão sobre os tokens M3,
como na Platform — manter as duas apps parecidas vale mais do que seguir uma
lista feita antes de a Platform existir. Os dados vêm de Server Components e as
escritas de Server Actions, por isso não há estado de cliente para uma
biblioteca de cache gerir.

**Cookies com nomes próprios** (`ner_admin_sessao`). Em desenvolvimento a
Platform está em `localhost:3010` e o painel em `localhost:3020`, e os cookies
não são isolados por porta — com nomes iguais, entrar num lado terminava a
sessão do outro.

## Permissões

O papel mínimo para entrar é **TREASURER** (`MIN_ROLE` em `src/lib/session.ts`).
Hoje tudo o que o painel mostra é dinheiro; um pastor ou um líder entrariam num
painel onde todos os ecrãs lhes dariam 403. A secção de terapia exige
**CHURCH_ADMIN**.

Esconder menus é cortesia: **quem decide é sempre o backend**, em cada rota.

## A secção de terapia não lê consultas

A administração aprova voluntários, pausa quem deixou de atender e corrige o
perfil público. Não há — nesta app ou na API — forma de chegar ao motivo de um
pedido ou às notas de uma sessão. Gerir a secção não é autorização clínica.
Ver o cabeçalho de `src/lib/therapy.ts`.

## O que falta no backend

Encontrado a construir isto; nada aqui é contornável do lado do frontend.

| Falta                                   | Consequência no painel                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| `?status=` na listagem de psicólogos    | não há fila de aprovação — aprova-se pelo identificador devolvido ao registar    |
| pesquisa de utilizadores (`GET /users`) | registar um psicólogo exige colar o `userId` à mão                               |
| `PATCH /churches/:id`                   | Configurações é só de leitura                                                    |
| `GET /beneficiaries/balances`           | os saldos são N chamadas em paralelo, uma por beneficiário                       |
| desfazer uma confirmação manual         | confirmar um pagamento à mão não se desfaz — daí a confirmação antes de submeter |

## Aviso

**O NetShop não tem ambiente de testes.** Com as credenciais preenchidas no
backend, carregar em "Liquidar" neste painel envia dinheiro real.
