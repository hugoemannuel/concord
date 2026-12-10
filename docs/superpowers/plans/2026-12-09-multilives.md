# Plano: multilives

Spec: [2026-12-09-multilives-design.md](../specs/2026-12-09-multilives-design.md).
Cada tarefa: teste primeiro (falhando pelo motivo certo), código mínimo, verde.
Ciclo: `node scripts/affected-tests.mjs loop`.

1. `lib/liveShelf.ts`: `splitStageScreens(screens, hasCameras)` (palco × faixa),
   `focusCandidate(screens, focusedId)`, `liveCounts(screens)`.
2. `lib/remoteAudioEntries.ts`: `soloId` muta o som das outras lives (voz nunca).
3. `store/liveSoloStore.ts`: `toggle(id)`, `prune(sharers)`; `useForgetEndedLives`
   chama `prune`; `CallOverlay` passa o solo ativo (`activeSolo`, só se assistida).
4. `store/participantStripStore.ts`: `showNonVideo` salvo + `toggleNonVideo`.
5. `MosaicStage`: palco só com as lives do `splitStageScreens`; faixa com as da
   prateleira e, se `showNonVideo`, quem está sem vídeo.
6. `StagePeopleStrip` (foco): sem `showNonVideo`, só quem tem vídeo.
7. Ícones `GridIcon`, `FocusLayoutIcon`.
8. `SoloAudioButton` + `SoloAudioChip`; entram em `StreamAudioControls` e
   `ScreenTileOverlays`.
9. `LivesPanel` e `StageToolbar` (Grade/Foco, Lives, Sem vídeo).
10. `CallStage` monta a barra quando há live.
11. `affected-tests pr`, revisão, PR para `develop`.
