# Plano — Edição rápida de nota no cartão de perfil (issue #891)

Issue: https://github.com/hugoemannuel/concord/issues/891
Base: `upstream/develop` (`8931b1bc`)
Branch: `feat/editar-nota-no-cartao`

## Decisões
- Escopo: Backend (`backend/`), Desktop/Web (`frontend/`) e Mobile (`mobile/`).
- Experiência: edição **inline/popover direto no balão da nota** (`CardNote`), vazio ou preenchido, no `UserProfileCard`, `UserProfileModal` e `ProfileScreen` (mobile). Prévia de Configurações → Perfis mantém `onEdit`.
- Escopo global vs. servidor: respeita o escopo exibido no cartão (`PATCH /api/servers/:id/my-profile` com `{ status_text }` e ação `Usar nota global` via `{ status_text: null }`; ou `PUT /api/users/me/status-text` no global).
- Sem ADR novo: segue o padrão de `PUT /api/users/me/status`, `PATCH /api/servers/:id/my-profile`, `features/profile/lib` e `CardNote`.

## Textos de UI aprovados
- Balão vazio: `Adicionar uma nota`
- `aria-label` / dica do balão preenchido: `Editar nota`
- Título inline (global): `Nota`
- Título inline (servidor): `Nota neste servidor`
- Placeholder: `No que você está pensando?`
- Validação de tamanho: `Até 128 caracteres.`
- Botões: `Salvar`, `Limpar`, `Cancelar`, `Usar nota global`
- Toast de erro: `Não foi possível salvar a nota.`

## Etapas
1. **Backend (TDD)**: `PUT /api/users/me/status-text` em `internal/user`, `internal/apiaccess`, `internal/apidoc`, `site/dev/openapi.json` e `scripts/dev-docs.mjs`.
2. **Desktop/Web (TDD)**: `lib/noteEditor.ts`, `api/users.ts`, `store/meActions.ts`, `CardNoteEditor.tsx`, `CardNote.tsx`, `useProfileCardPlacement.ts`, `useProfileViewModel.ts`, `ProfileCardBody.tsx`, `UserProfileCard.tsx`, `UserProfileModal.tsx`.
3. **Mobile (TDD)**: `lib/noteEditor.ts`, `api/users.ts`, `lib/myNote.ts`, `CardNoteEditor.tsx`, `CardNote.tsx`, `ProfileCard.tsx`, `ProfileScreen.tsx`.
4. **Verificação & Revisão**: `node scripts/affected-tests.mjs pr --base upstream/develop`, revisão de UI (`web-design-guidelines`) e code review em subagente limpo.
5. **E2E Docker com vídeo**: `scripts/e2e-nota-cartao.mjs` contra Postgres 17 descartável em Docker + backend Go + app web Vite + Playwright gravando `.webm` e screenshots em 360/768/1280 px.
