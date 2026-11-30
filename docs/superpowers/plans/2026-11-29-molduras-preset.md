# Plano de implementação — Molduras de avatar por presets

Spec: [2026-11-29-molduras-preset-design.md](../specs/2026-11-29-molduras-preset-design.md)
ADR: [0075-molduras-preset-no-backend.md](../../adr/0075-molduras-preset-no-backend.md)

## Tarefas

1. **Gerador e catálogo de 132 presets WebP (`scripts/generate-decorations/` → `backend/assets/decorations/`)**:
   - `webpMux.mjs` + `webpMux.test.mjs`: muxer RIFF Animated WebP puro em Node.js (VP8X + ANIM + ANMF), validado com `node --test`.
   - `catalog.mjs`, `renderer.html`, `generate.mjs`: renderiza os 132 presets originais em `240×240` (99 animados em 20 quadros + `-still.webp`, 33 estáticos) via Chromium local (`playwright`), validando dimensões, transparência central e teto de tamanho.
2. **Migration `000222` e Backend Go (TDD)**:
   - Migration `000222_avatar_decoration_presets.{up,down}.sql` (*zero-downtime*: adiciona `avatar_decoration_id` e zera `avatar_decoration_url`).
   - `internal/cosmetics/`: `decorations.go` (132 presets, `ValidDecoration`, `ValidMemberDecoration`, `DecorationURL`, `DecorationURLExpr`), `cosmetics.go` (`Look` com `AvatarDecorationID` e `AvatarDecorationURL`), `handler.go` + `routes.go` (`GET /api/decorations/:asset` e `/static` com cache imutável e proteção contra *path traversal*), ligado em `cmd/wire_cosmetics.go` e `cmd/env.go`.
   - `internal/user/`: `PUT /users/me/decoration` e `DELETE /users/me/decoration`, validação do preset, atualização em `users`, `user:update`.
   - `internal/memberprofile/`: remover upload de moldura, suportar `avatar_decoration_id` (`null`/`"none"`/`<id>`) no `PATCH /servers/:id/my-profile` e nas expressões SQL.
   - `internal/conversation/` e demais testes (`friendship`, `level`, `call`, `server`): usar `avatar_decoration_id` e `DecorationURLExpr`.
   - `scripts/deploy-vps.sh` + `deploy-vps.test.mjs`: sincronizar `backend/assets/decorations/` para `$DIR/decorations/`.
3. **Frontend React/TypeScript (TDD + Responsivo)**:
   - `features/profile/lib/decorationCatalog.ts` + `decorationCatalog.test.ts` (sincronia 1:1 com Go e existência dos 231 arquivos WebP no disco).
   - `profileMedia.ts` (preservar `?v=1` no `/static`), `cosmetics.ts` e `assets/main.css` (`[data-decoration]` com `object-fit: contain`, sem `mask-image`/`border-radius`), `Avatar.tsx` (`prefers-reduced-motion`).
   - APIs e `memberProfile.ts`: `setDecoration`, `overlayDecoration`, estados `'nameplate'` e `'decoration'`.
   - Limpeza do upload/crop de moldura e separação de `"Faixa"` (`CosmeticsTile` / `CosmeticsModal`).
   - Nova UI em `features/settings/components/profile/decorations/` (`DecorationTile`, `DecorationPreview`, `DecorationGrid`, `DecorationModal`) + integração em `ProfileTiles.tsx`, `ProfileEditModal.tsx`, `ProfileEditorBody.tsx` e `MemberProfileEditor.tsx`.
4. **Verificação final**:
   - `node scripts/check-migrations.mjs`, `node scripts/affected-tests.mjs pr --base upstream/develop`, `go build ./...`, `yarn build:web`, inspeção de `git status`/`git diff`.
