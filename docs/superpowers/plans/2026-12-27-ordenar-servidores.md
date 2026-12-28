# Plano: Ordenar servidores e pastas no trilho (Desktop/Web)

- Data: 2026-12-27
- Spec: [2026-12-27-ordenar-servidores-design.md](../specs/2026-12-27-ordenar-servidores-design.md)
- ADRs seguidos (sem novo ADR): [0049](../../adr/0049-ordem-e-pastas-de-servidores.md), [0052](../../adr/0052-arrastar-canais-e-categorias.md)
- Branch: `feat/melhoria-ordenar-servidores` (a partir de `upstream/develop` `501c99ce7`)

## Resumo

Substituir o drag-and-drop HTML5 nativo do trilho de servidores por eventos de
ponteiro (padrão do ADR 0052), com fantasma movido via `translate3d` em
`Portal` (sem re-renderizar a lista a cada pixel), hit-testing contínuo sem
zonas mortas, deslocamento suave dos ícones vizinhos, peek de pasta recolhida,
auto-scroll, criação silenciosa de pasta (sem abrir modal automaticamente),
toque longo unificado (arrastar ao mover, menu ao soltar parado) e fila
coalescida de gravação em `serverLayoutStore` protegida contra ecos WS.

## Baseline CRAP (antes)

Medido com `vitest run --coverage.enabled --coverage.provider=v8` + `scripts/lib/ts-functions.mjs` + `scripts/lib/crap.mjs` (o `vitest related` dentro de `scripts/crap.mjs` ficou travado neste ambiente Windows/OneDrive):

- **121 funções medidas, 0 acima do limite 15**
- Maiores valores:
  - `ServerFolderItem.tsx:69` (`ServerFolderItem`): complexidade 11, cobertura 86%, CRAP **11.4**
  - `serverRailDrop.ts:86` (`computeTopLevelDrop`): complexidade 7, cobertura 85%, CRAP **7.2**
  - `serverRailDrop.ts:37` (`decodeRailDrag`): complexidade 7, cobertura 100%, CRAP **7.0**
  - `serverRailDrop.ts:52` (`isSameDragSource`): complexidade 7, cobertura 100%, CRAP **7.0**
  - `useServerRailDrag.ts:76` (`folderMemberZone`): complexidade 4, cobertura 50%, CRAP **6.0**
  - `ServerRailItem.tsx:52` (`ServerRailItem`): complexidade 5, cobertura 82%, CRAP **5.2**
  - `serverLayoutStore.ts:61` (`fetchLayout`): complexidade 4, cobertura 80%, CRAP **4.1**
  - `useRailMenuTrigger.ts:35` (`onContextMenu`): complexidade 2, cobertura 20%, CRAP **4.0**
  - `sidebarDragGesture.ts:44` (`startDragGesture`): complexidade 3, cobertura 100%, CRAP **3.0**

## Arquivos e responsabilidades

### Refatorações estruturais (commit próprio, antes do comportamento)
- `frontend/src/renderer/src/features/servers/lib/sidebarDragGesture.ts` + `.test.ts`:
  campo opcional `onHoldTap?: () => void` em `GestureEnv` para toque longo parado
  chamar menu em vez de drop. Compatível com `useSidebarDrag`.
- `frontend/src/renderer/src/features/servers/lib/railLayoutQueue.ts` + `.test.ts` (novo):
  fila serial coalescida para `saveServerLayout`.
- `frontend/src/renderer/src/features/servers/store/serverLayoutStore.ts` + `.test.ts`:
  integra `railLayoutQueue`, `lastConfirmed` e ignora eco WS `server:layout`
  enquanto há gravação em voo.
- `frontend/src/renderer/src/features/servers/hooks/useRailMenuTrigger.ts` + `.test.ts`:
  opção `touchLongPress` (default `true` para manter `GuestVisitsRail`).

### Mudança de comportamento (commit próprio)
- `frontend/src/renderer/src/features/servers/lib/serverRailDrop.ts` + `.test.ts`:
  remove HTML5 DnD (`RAIL_DRAG_MIME`, `activeRailDrag`, `encodeRailDrag`,
  `decodeRailDrag`, `buildRailDragHandlers`, `resolveMoveIndex`); adiciona
  `computeRailHover` contínuo, `resolveRailDrop` honesto, `sameRailTarget`,
  `sameRailLayout`, `railDragPointInList`, `railPeekCandidate`,
  `computeRailShifts`, `railDropActionKind`, `railAnnouncement`.
- `frontend/src/renderer/src/features/servers/components/ServerRailDragGhost.tsx` + `.test.tsx` (novo):
  fantasma em `createPortal(..., document.body)` com `translate3d` direto no DOM.
- `frontend/src/renderer/src/features/servers/hooks/useServerRailDrag.ts` + `.test.ts`:
  usa `startDragGesture` + `createPeekTimer` + `autoScrollStep`, lê rects
  subtraindo `shiftPx`, não abre `folderModal` ao criar pasta por drag.
- `frontend/src/renderer/src/features/servers/components/ServerRail.tsx`:
  garante `min-h-0` na coluna para rolagem correta.
- `frontend/src/renderer/src/features/servers/components/ServerRailList.tsx` + `.test.tsx`:
  `data-dnd="rail-list"`, `ServerRailDragGhost`, `sr-only` de anúncios.
- `frontend/src/renderer/src/features/servers/components/ServerRailItem.tsx` + `.test.tsx`:
  remove `scale-110`, aplica `shiftPx`, suprime `ServerHoverCard` no arrasto.
- `frontend/src/renderer/src/features/servers/components/ServerFolderItem.tsx` + `.test.tsx`:
  remove `scale-110`, exporta `MiniServerGrid`, separa `entryProps` e
  `headerDragProps`, aplica `shiftPx`.
- `frontend/src/renderer/src/features/servers/components/ServerRailOrdering.e2e.test.tsx`:
  atualiza asserção de criação de pasta por arrasto (sem abrir modal) e cobre
  novas propriedades de ponteiro/deslocamento.

## Tarefas (TDD)

1. **Estrutural A**: `onHoldTap` em `sidebarDragGesture.ts` + testes de toque
   longo parado, movido e sem `onHoldTap`.
2. **Estrutural B**: `railLayoutQueue.ts` + `serverLayoutStore.ts` + testes de
   serialização, coalescência, erro e eco WS em voo.
3. **Estrutural C**: `touchLongPress` em `useRailMenuTrigger.ts` + testes.
   - Commit: `refactor(servers): prepara gesto de ponteiro, fila de layout e menu para arrasto do trilho`
4. **Comportamento A**: nova lógica pura em `serverRailDrop.ts` + testes
   completos (zonas contínuas, no-op, criação `32%–68%`, pasta aberta, peek,
   shifts, anúncios).
5. **Comportamento B**: `ServerRailDragGhost.tsx` + `useServerRailDrag.ts` +
   testes.
6. **Comportamento C**: integração em `ServerRail`, `ServerRailList`,
   `ServerRailItem`, `ServerFolderItem` + atualização de testes e E2E.
   - Commit: `feat(servers): substitui drag nativo do trilho por eventos de ponteiro com fantasma e deslocamento`
7. **Verificação e revisão**:
   - Auditar UI com `web-design-guidelines`.
   - Confirmar CRAP ≤ 15 nas funções tocadas/criadas.
   - Rodar `node scripts/affected-tests.mjs pr` (e testes da barra de canais).
   - Code review em subagente limpo contra spec e plano.
