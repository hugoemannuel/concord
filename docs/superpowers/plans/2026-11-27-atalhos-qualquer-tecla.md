# Plano: atalhos com qualquer tecla (issue #633)

Decisão e limites: [ADR 0076](../../adr/0076-atalhos-qualquer-tecla.md).

Objetivo: os três sistemas de atalho (app, overlay, mesa de áudio) aceitam qualquer
tecla, sozinha ou com Ctrl/Alt/Shift (Super/Win no overlay e fora do Mac), com uma só
biblioteca de captura, validação e rótulo. Atalho salvo continua valendo.

## Estrutural (commits próprios, sem mudar comportamento)

1. Mover `main/overlay/globalKeybinds.ts` para `main/keybinds/` (não é do overlay).
2. `useGlobalShortcuts`: o `switch` das ações vira uma tabela; a regra de "pode rodar
   agora" (`canRun`) vai para `settings/lib/shortcutGate.ts`, pura e testada.

## Comportamento (TDD: teste primeiro em cada passo)

3. `shared/lib/hotkeys/`: tabela de teclas (`hotkeyKeys.ts`), modelo
   `[modificadores]+tecla` com parse tolerante, forma canônica, rótulo pt-BR,
   accelerator e "tecla de digitar" (`hotkey.ts`), captura de keydown com a regra
   `key` × `code` (`captureHotkey.ts`), campo editável (`editableTarget.ts`) e leitura
   dos atalhos antigos da mesa (`legacyHotkey.ts`). Testes de compatibilidade.
4. Atalhos do app: `settings/lib/keybinds.ts` passa a usar a lib (mouse fica lá);
   `useGlobalShortcuts` respeita campo editável (D2) também no disparo vindo do main.
5. Global (D3), no main: `main/keybinds/hookKeys.ts` (tecla → keycodes do
   uiohook), `hookMatcher.ts` (sem auto-repetição, modificadores exatos),
   `globalPlan.ts` (Ctrl/Alt/Super → `globalShortcut`; o resto → hook) e
   `globalKeybinds.ts` com o hook ligado só quando há tecla/botão para ele. O
   status por ação vira `ok | taken | unsupported` (aviso certo em cada caminho).
6. Overlay (D4): `overlayShortcut.ts` usa a lib (sem exigir modificador; Esc
   reservado; só teclas que o accelerator representa); campo com tokens de design,
   `<button>` e rótulo legível; aviso curto para tecla de digitar sozinha.
7. Mesa de áudio (D5): captura e comparação pela lib, atalhos antigos lidos pela
   compatibilidade; botão explícito para tirar o atalho (Backspace/Delete agora são
   atalho).
8. Telas (D6): textos de ajuda e erro novos; `HotkeyKeys` (`shared/ui`) mostra as
   teclas nas três telas.
9. Docs: ADR 0076 + índice, `docs/overlay-nativo.md`.

## Verificação

`node scripts/affected-tests.mjs loop` a cada ciclo; no fim `affected-tests pr` e
`crap.mjs`. Hook global e overlay só com fakes (sem Windows/jogo aqui).

Pendência registrada: aviso de conflito entre sistemas (app × overlay × sons).
