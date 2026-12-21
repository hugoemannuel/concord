# Plano: cor em degradê e ícone no cargo

Objetivo: o cargo ganha três estilos de cor (lisa, degradê e holográfica) e um ícone
(imagem ou emoji), grátis em todo servidor. Decisões em
[ADR 0112](../../adr/0112-cor-em-degrade-e-icone-do-cargo.md).

## Contrato

`Role` (JSON) ganha, sempre presentes: `color_style` (`solid`, `gradient`, `holographic`),
`color_secondary` (inteiro ou `null`), `icon_url` (caminho ou `null`) e `icon_emoji`
(texto ou `null`). `color` continua sendo a primeira cor: app antigo mostra a cor lisa.

- `PATCH /servers/:id/roles/:roleId` (e o `POST`) aceita `color_style` e `color_secondary`.
  Mandar só `color` (app antigo) volta o cargo para a cor lisa; mandar só outros campos não
  mexe na cor.
- `POST /servers/:id/roles/:roleId/icon` (multipart, `file`), `PUT …/icon` (`{"emoji"}`) e
  `DELETE …/icon`. Respondem o cargo e emitem `role:update`.
- `GET /role-icons/:iconId`: sem token, cache imutável.

## Tarefas (teste primeiro em cada uma)

1. Estrutural (backend): `ServeImmutableImage` ao lado do `ServeImage`.
2. Migration e as colunas nos dois leitores de `roles` (`role` e `permission`).
3. `role/color.go`: as regras de estilo e cores; `apply` passa a chamá-lo.
4. `role/icon*.go`: regra (hierarquia, @everyone), imagem (bytes, 256 KB, quadrada, lado
   máximo), emoji, apagar arquivo na troca, na remoção e ao apagar o cargo; faxina para o
   servidor apagado. Auditoria. Ligação em `cmd/wire_role_icons.go`.
5. Estrutural (frontend): `legibleOn` sai de `readableColor`.
6. `servers/lib/rolePaint.ts` (cores por cargo, claro e escuro) e `StyledName` com `rolePaint`.
7. Superfícies: chat (nome, resposta, fixadas, busca), menção e autocompletar, lista de
   membros, cartão de perfil, chamada, editor e as bolinhas de cor.
8. `RoleIcon` no chat e na lista; editor: estilo de cor e ícone.
9. Auditoria (rótulos), Android (lista, chat, menção, editor), docs, changelog.
10. Revisão, `affected-tests pr`, conferência com `curl` e no app web.
