# Ordenar servidores e pastas no trilho — Melhoria de interação e desempenho

- Data: 2026-12-27
- Branch: `feat/melhoria-ordenar-servidores`
- Referências: [ADR 0049](../../adr/0049-ordem-e-pastas-de-servidores.md), [ADR 0052](../../adr/0052-arrastar-canais-e-categorias.md)

## Objetivo

Reconstruir a experiência de arrastar e soltar para ordenar servidores e pastas
no trilho lateral esquerdo do app desktop/web (`frontend/`), eliminando o
travamento, as zonas mortas, a tremedeira visual, a criação acidental de pastas e
as corridas entre arrastos rápidos e eventos WebSocket.

## Diagnóstico do estado atual

A implementação inicial (`ADR 0049`) usava HTML5 Drag-and-Drop nativo e gerava
sete problemas concretos:

1. **Re-render completo a cada pixel movido**: `onDragOver` em `serverRailDrop.ts`
   criava um novo objeto de alvo a cada disparo (60–120 Hz) e chamava
   `setDropTarget(...)` sem comparar com o alvo anterior, re-renderizando toda a
   `ServerRailList` a cada frame.
2. **Zonas mortas do HTML5 DnD**: os eventos só existiam nos botões de 48×48 px.
   Os vãos de `gap-2` (8 px), as laterais (`px-2`), o início/fim da lista e a
   borda da pasta aberta não respondiam ao `dragOver`, fazendo o cursor piscar
   para "proibido" e descartando drops silenciosamente. Além disso, faltava
   auto-scroll e suporte a toque.
3. **Pasta aberta com arrasto quebrado**: em `ServerFolderItem.tsx`, `dragProps`
   ficava apenas no cabeçalho de 48×48 px, mas o indicador visual ficava fora da
   pílula inteira — dificultando soltar logo abaixo de uma pasta aberta ou tirar
   um servidor de dentro dela.
4. **Tremedeira (jitter) no hover de agrupar**: `dropZone === 'inside'` aplicava
   `scale-110` no elemento medido por `getBoundingClientRect()`, fazendo o alvo
   oscilar entre `inside` e `before`/`after`.
5. **Criação acidental de pasta + modal intrusivo**: a zona central ocupava 44%
   do ícone (`28%–72%`) e, ao soltar, abria o `ServerFolderModal` bloqueando a
   tela inteira.
6. **Indicador visual enganoso**: `resolveMoveIndex` em `serverRailDrop.ts`
   forçava troca com o vizinho mesmo quando a linha indicadora apontava para a
   posição atual do servidor.
7. **Corrida entre arrastos rápidos e WebSocket**: `serverLayoutStore.ts` não
   enfileirava gravações `PUT /users/me/server-layout`, e um eco `server:layout`
   chegando durante outro arrasto otimista podia puxar a lista de volta.

## Decisões (alinhadas em sessão de grill)

1. **Escopo restrito ao desktop/web (`frontend/`)**: onde está o travamento de
   drag-and-drop. App Android (`mobile/`) e contrato do backend Go
   (`GET/PUT /users/me/server-layout` e evento WS `server:layout`) permanecem
   inalterados.
2. **Criação de pasta silenciosa e mais precisa**: zona central mais estreita
   (`32%–68%` do ícone de servidor) para evitar agrupamentos acidentais ao
   reordenar. Ao soltar no centro de outro servidor, a pasta nasce **expandida**
   com o nome padrão (`"Pasta de servidores"`) **sem abrir modal**. A pessoa
   renomeia quando quiser pelo menu de contexto ("Editar pasta").
3. **Feedback visual estilo Discord completo, sem dependência nova**:
   - Motor de **Pointer Events** reutilizando `sidebarDragGesture.ts` e
     `autoScrollStep` (padrão do [ADR 0052](../../adr/0052-arrastar-canais-e-categorias.md)).
   - Fantasma renderizado em `Portal` no `document.body` (porque o `<aside>` usa
     `backdrop-blur-2xl`), movido diretamente via `ref.style.transform =
     translate3d(...)` a 60 fps sem re-renderizar o React.
   - Deslocamento suave (`translateY`) dos vizinhos abrindo espaço + linha
     indicadora nítida que só aparece quando o drop realmente muda o layout.
   - Destaque de pasta/agrupamento via `ring-2 ring-brand bg-brand/20` (sem
     `scale-110`, eliminando a tremedeira geométrica).
   - Auto-scroll nas bordas superior e inferior do trilho.
   - **Peek**: pairar ~600 ms com um servidor sobre uma pasta recolhida expande
     a pasta temporariamente durante o arrasto.
   - Zonas contínuas no início/fim da lista, nos vãos entre itens e na borda
     inferior da pílula de pasta aberta para retirar servidores com facilidade.
4. **Toque unificado (360 px / tablets web)**: segurar o dedo (`280 ms`) ativa o
   modo de interação. Mover `>= 10 px` arrasta o servidor/pasta; soltar parado
   após ativar cancela o arrasto e abre o menu de contexto ao lado do ícone. No
   mouse, botão direito continua abrindo o menu; no teclado, tecla de menu /
   `Shift+F10` continua abrindo o menu e oferecendo "Mover para…".
5. **Fila coalescida de gravação**: `railLayoutQueue.ts` serializa os `PUT`s e
   coalesce múltiplos arrastos rápidos (envia o primeiro e depois apenas o
   último). Enquanto a fila está ocupada, ecos `server:layout` do WS são
   ignorados para não sobrescrever o estado otimista.

## Arquitetura

Não é necessário novo ADR: a solução aplica diretamente padrões já aceitos no
repositório — [ADR 0049](../../adr/0049-ordem-e-pastas-de-servidores.md) (layout
reconciliado por usuário), [ADR 0052](../../adr/0052-arrastar-canais-e-categorias.md)
(Pointer Events sem dependência externa) e `channelReorderQueue` (serialização
de gravações com proteção contra eco WS).

Todos os arquivos moram em `frontend/src/renderer/src/features/servers/`:

| Arquivo | Papel |
|---|---|
| `lib/sidebarDragGesture.ts` | Suporte opcional a `onHoldTap` para toque longo parado virar menu |
| `lib/railLayoutQueue.ts` | Fila serial coalescida para `saveServerLayout` (nova) |
| `store/serverLayoutStore.ts` | Integração da fila + `lastConfirmed` + guarda contra eco WS durante envio |
| `hooks/useRailMenuTrigger.ts` | Opção `touchLongPress` (default `true` para manter `GuestVisitsRail`) |
| `lib/serverRailDrop.ts` | Hit-testing contínuo, `resolveRailDrop` honesto, `computeRailShifts`, `railPeekCandidate`, `railDropActionKind`, `railAnnouncement` (sem HTML5 DnD) |
| `components/ServerRailDragGhost.tsx` | Fantasma em `Portal` movido direto via DOM (`translate3d`) (novo) |
| `hooks/useServerRailDrag.ts` | Cola gesto, leitura estável de rects (subtraindo `shiftPx`), peek e auto-scroll |
| `components/ServerRail.tsx` | `min-h-0` para garantir rolagem limpa da lista |
| `components/ServerRailList.tsx` | Container `data-dnd="rail-list"`, ghost e região `sr-only` de anúncios |
| `components/ServerRailItem.tsx` | Remove `scale-110`, aplica `shiftPx`, suprime hover card durante arrasto |
| `components/ServerFolderItem.tsx` | Remove `scale-110`, separa `entryProps` e `headerDragProps`, exporta `MiniServerGrid`, aplica `shiftPx` |

## Comportamento responsivo e acessibilidade

- **360 px (toque / mobile web)**: segurar 280 ms ativa; mover `>= 10 px` arrasta
  com auto-scroll; soltar parado abre o menu de contexto ao lado do ícone.
  Fantasma fica preso dentro da viewport (`window.innerWidth`/`innerHeight`).
- **768 px e 1280 px (tablet / desktop)**: mouse inicia arrasto ao mover `>= 5 px`;
  botão direito abre menu de contexto.
- **Teclado**: tecla de menu / `Shift+F10` abre o menu com "Mover para…" (criar
  pasta, mover para pasta, tirar da pasta, subir/descer).
- **Movimento reduzido**: transições de `translateY` usam
  `motion-reduce:transition-none`.
- **Leitores de tela**: anúncios em português via `<p role="status" className="sr-only">`.
- **Foco e hover**: `ServerHoverCard` é suprimido enquanto qualquer item está
  sendo arrastado para não cobrir as zonas de soltar.

## Textos

Nenhum texto visível novo além do que já existe (toast de erro
`"Não foi possível salvar a ordem dos servidores."` e nome padrão
`"Pasta de servidores"`). Os anúncios de acessibilidade ficam apenas em
`sr-only`:

- `"Pasta criada com os servidores."`
- `"Servidor movido para a pasta <nome>."`
- `"Item movido para o topo."` / `"Ordem atualizada."`

## Fora de escopo

- App Android (`mobile/`).
- Mudanças de API, schema de banco ou eventos WebSocket no `backend/`.
- Novas dependências no `package.json`.
- Edição inline do nome da pasta direto no trilho (continua pelo menu → "Editar pasta").

## Verificação de ponta a ponta

1. Testes unitários cobrindo: `onHoldTap` em `sidebarDragGesture`, fila coalescida
   em `railLayoutQueue`, corrida `saveLayout` × WS em `serverLayoutStore`, opção
   `touchLongPress` em `useRailMenuTrigger`, hit-testing contínuo/shifts/peek/no-op
   em `serverRailDrop`, `ServerRailDragGhost` e `useServerRailDrag`.
2. Testes de componente e fluxo integrado (`ServerRailItem.test.tsx`,
   `ServerFolderItem.test.tsx`, `ServerRailList.test.tsx`,
   `ServerRailOrdering.e2e.test.tsx`), confirmando que criar pasta por arrasto
   nasce expandida **sem abrir o modal**.
3. Regressão zero na barra de canais (`sidebarDragGesture.test.ts` e
   `sidebarDrop.test.ts`).
4. Gate completo `node scripts/affected-tests.mjs pr` verde (testes afetados,
   `typecheck`, `check-structure`, `check-design`, CRAP ≤ 15).
5. Revisão de UI com `web-design-guidelines` e code review em subagente limpo.
