# Rank global de servidores — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** aba Servidores no Rank global (desktop, web e Android), opção de ocultar nome/ícone por servidor e um anúncio único reaproveitável.

**Architecture:** pacote Go novo `internal/serverranking` (lê `server_levels`, coluna nova `servers.show_in_ranking`, censura por quem pede, cache de 60 s), no molde de `internal/level/ranking*.go`. No desktop, arquivos novos em `features/ranking` e `features/serverranking`, e a feature nova `features/announcements`, ligada na vaga `idle` do `ReleaseGate`. O app Android repete o mesmo desenho em `mobile/src/features`.

**Tech Stack:** Go 1.26 + Gin + pgx; React + Zustand + Tailwind v4 + Vitest; Expo SDK 58 + Jest.

**Spec:** `docs/superpowers/specs/2026-12-10-rank-global-servidores-design.md`

## Global Constraints

- CRAP ≤ 15 em toda função tocada (`node scripts/crap.mjs --files …`).
- Nada novo em `callStore`, `chatStore`, `serverStore`, `call/service.go`; não tocar `internal/server/repository.go` nem `internal/serverlevel`.
- Sem dependência nova (go.mod, package.json).
- Ícones de `shared/ui/icons` (`CrownIcon`, `EyeOffIcon`), `Button`/`IconButton`/`CloseButton`, só tokens, `focus-ring`; `scripts/check-design.mjs` verde.
- 360 px a telas largas, toque e teclado.
- Português em código, UI, commits; sem atribuição a IA; sem citar o nome do outro app.
- Textos exatos (aprovados):
  - Título: `Chegou o rank global de servidores`
  - Corpo: `Agora os servidores da Salinha também têm um placar. A posição vem do nível do servidor, que sobe com a atividade dos membros: mensagens, calls, lives e gente nova.`
  - Destaque forte: `Já vem ativado em todos os servidores, com nome e ícone visíveis.`
  - Destaque: `Administra um servidor e prefere esconder? É só desativar nas configurações dele. O servidor continua no rank, mas aparece como Servidor oculto.`
  - Caminho: `Configurações do servidor › Rank global`
  - Botões: `Ver o rank`, `Entendi`
  - Seção: `Rank global`; switch: `Mostrar nome e ícone no rank global`; ajuda: `O servidor sempre entra no rank pelo nível. Com esta opção desligada, quem não é membro vê o servidor como Servidor oculto, sem nome nem ícone. Os membros continuam vendo normal.`
  - Linha oculta: `Servidor oculto`; vazio: `Nenhum servidor no rank ainda.`; erro: `Não foi possível carregar o rank de servidores.`

## Review Focus

1. Servidor oculto visto por quem não é membro: nem `name`, nem `icon_url`, nem `server_id` na resposta JSON (teste no handler, Task 3).
2. Dois servidores ocultos no top: as chaves de lista no React não colidem (`server_id` vazio) → chave `oculto-<position>` (teste, Task 4).
3. localStorage com valor corrompido ou bloqueado: o anúncio ainda abre e fechar não quebra (teste, Task 6).
4. Anúncio, Novidades e atualização obrigatória nunca juntos: com Novidades pendentes, o gate de anúncio não renderiza (teste, Task 6).
5. Servidor apagado entre o cache e a página: `mine` e `entries` não quebram (a consulta de membros só devolve o que existe; teste no serviço, Task 2).

---

## PR 1 — backend + desktop/web (branch `feat/rank-global-servidores`)

### Task 1: Migration e repositório `serverranking`

**Files:**
- Create: `backend/migrations/000242_server_ranking_visibility.up.sql`, `.down.sql`
- Create: `backend/internal/serverranking/model.go`, `repository.go`
- Test: `backend/internal/serverranking/repository_db_test.go`

**Interfaces:**
- Produces (`model.go`):
  ```go
  type Entry struct {
      Position    int     `json:"position"`
      ServerID    string  `json:"server_id"`
      Name        string  `json:"name"`
      IconURL     *string `json:"icon_url"`
      Hidden      bool    `json:"hidden"`
      IsMember    bool    `json:"is_member"`
      MemberCount int     `json:"member_count"`
      Level       int     `json:"level"`
      XP          int64   `json:"xp"`
      show        bool    // servers.show_in_ranking; não vai no JSON
  }
  type Mine struct {
      ServerID string  `json:"server_id"`
      Name     string  `json:"name"`
      IconURL  *string `json:"icon_url"`
      Position int     `json:"position"`
      Level    int     `json:"level"`
      XP       int64   `json:"xp"`
  }
  type Ranking struct { Entries []Entry `json:"entries"`; Mine []Mine `json:"mine"` }
  ```
- Produces (`repository.go`, `type Repository struct{ db *pgxpool.Pool }`, `NewRepository(db) *Repository`):
  - `TopServers(ctx, limit int) ([]Entry, error)` — sem Position/Level, com `show`.
  - `MineOf(ctx, userID string) ([]Mine, error)` — Position calculada no SQL pela mesma ordem; sem Level.
  - `MembersAmong(ctx, userID string, serverIDs []string) (map[string]bool, error)`
  - `ShowInRanking(ctx, serverID string) (bool, error)` — `pgx.ErrNoRows` vira `ErrServerNotFound`.
  - `SetShowInRanking(ctx, serverID string, show bool) (before bool, err error)`
  - `var ErrServerNotFound = errors.New("server not found")`

- [ ] **Step 1: Migration.** Up: `ALTER TABLE servers ADD COLUMN show_in_ranking boolean NOT NULL DEFAULT true;` Down: `ALTER TABLE servers DROP COLUMN show_in_ranking;`
- [ ] **Step 2: Testes de banco que falham** (padrão `testDB` de `serverlevel/repository_test.go`, pulando sem `TEST_DATABASE_URL`):
  - `TestTopServersOrdemEDesempate`: A xp 500, B xp 500 com `updated_at` mais antigo, C xp 0 → `[B, A]`, C fora.
  - `TestTopServersContaMembrosSemBot`: 2 membros + 1 bot → `MemberCount == 2`.
  - `TestTopServersTrazShow`: servidor com `show_in_ranking=false` → `show == false`.
  - `TestMineOfPosicoes`: pessoa membro de B (2º) → `[{ServerID: B, Position: 2}]`; não membro de nada → vazio.
  - `TestMembersAmong`: devolve `true` só para os ids em que é membro; id inexistente fica fora.
  - `TestSetShowInRankingDevolveAnterior`: `before == true` na 1ª troca para false; `ShowInRanking` lê false; id inexistente → `ErrServerNotFound`.
- [ ] **Step 3: Rodar e ver falhar.** `cd backend && go test ./internal/serverranking/ -run 'TestTop|TestMine|TestMembers|TestSet'` → FAIL (pacote/funções não existem).
- [ ] **Step 4: Implementar.** SQL: `FROM server_levels l JOIN servers s ON s.id = l.server_id WHERE l.xp > 0 ORDER BY l.xp DESC, l.updated_at ASC, l.server_id ASC`; membros por subconsulta `COUNT(*) FROM server_members m JOIN users u ON u.id = m.user_id WHERE m.server_id = s.id AND NOT u.is_bot`. `MineOf` com `RANK()`/`ROW_NUMBER()` sobre a mesma ordem, filtrado por `server_members.user_id = $1`.
- [ ] **Step 5: Rodar e ver passar** (com `TEST_DATABASE_URL` do Docker `concord-postgres` migrado).
- [ ] **Step 6: Commit** `feat(ranking): coluna show_in_ranking e repositório do rank de servidores`

### Task 2: Serviço do rank (cache, censura, meus servidores)

**Files:**
- Create: `backend/internal/serverranking/ranking.go`, `privacy.go`
- Test: `backend/internal/serverranking/ranking_test.go`, `privacy_test.go`

**Interfaces:**
- Consumes: `Entry`, `Mine`, `Ranking`, métodos do Task 1; `serverlevel.FromXP(xp int64) (int, int64, int64)`.
- Produces:
  ```go
  const DefaultLimit, MaxLimit = 100, 100
  type rankingStore interface {
      TopServers(ctx context.Context, limit int) ([]Entry, error)
      MineOf(ctx context.Context, userID string) ([]Mine, error)
      MembersAmong(ctx context.Context, userID string, serverIDs []string) (map[string]bool, error)
  }
  type Service struct { store rankingStore; ttl time.Duration; now func() time.Time; mu sync.Mutex; cached []Entry; cachedAt time.Time }
  func NewService(store rankingStore) *Service            // ttl 60s, now time.Now
  func (s *Service) Get(ctx context.Context, userID string, limit int) (Ranking, error)
  func forViewer(entries []Entry, members map[string]bool) []Entry   // privacy.go
  ```

- [ ] **Step 1: Testes que falham** (fake store como em `level/ranking_test.go`):
  - `TestRankingNumeraPosicoesENivel`: Position 1..n; `Level == serverlevel.FromXP(xp)`.
  - `TestRankingCacheDe60s`: duas chamadas dentro do TTL → `TopServers` 1 vez; depois de 61 s → 2.
  - `TestRankingErroNaoVaiProCache`.
  - `TestRankingLimite`: `limit 0` → 100; `limit 3` → 3 linhas.
  - `TestMineGanhaNivel` e `TestMineVazioViraListaVazia` (`Mine != nil`).
  - `TestForViewerOcultaParaQuemNaoEMembro`: `show=false`, não membro → `Hidden`, `Name==""`, `IconURL==nil`, `ServerID==""`, `IsMember==false`; Level/XP/MemberCount mantidos.
  - `TestForViewerMembroVeOculto`: `show=false`, membro → nome real, `Hidden==false`, `IsMember==true`.
  - `TestForViewerNaoMexeNoCache`: depois de `Get`, `s.cached[i].Name` intacto.
- [ ] **Step 2: Rodar e ver falhar.** `go test ./internal/serverranking/ -run 'TestRanking|TestMine|TestForViewer'`
- [ ] **Step 3: Implementar** `Get`: top do cache (cópia do slice antes de censurar) → `MembersAmong` com os ids da página → `forViewer` → `MineOf` com Level preenchido.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** `feat(ranking): serviço do rank de servidores com cache e censura`

### Task 3: Rotas, visibilidade e ligação

**Files:**
- Create: `backend/internal/serverranking/visibility.go`, `handler.go`, `routes.go`
- Create: `backend/cmd/wire_server_ranking.go`
- Modify: `backend/cmd/wire.go:153` (chamar `a.wireServerRanking()` logo depois de `a.wireServerLevel()`)
- Test: `backend/internal/serverranking/handler_test.go`, `visibility_test.go`

**Interfaces:**
- Consumes: `Service.Get`; `ShowInRanking`/`SetShowInRanking`; `a.permissionService` (tem `IsMember` e `Require`); `a.audit` (`audit.Recorder`).
- Produces:
  ```go
  type Permissions interface {
      IsMember(ctx context.Context, serverID, userID string) (bool, error)
      Require(ctx context.Context, serverID, userID string, want int64) error
  }
  type AuditRecorder interface { Record(ctx context.Context, e audit.Event) }
  type visibilityStore interface {
      ShowInRanking(ctx context.Context, serverID string) (bool, error)
      SetShowInRanking(ctx context.Context, serverID string, show bool) (bool, error)
  }
  type Visibility struct { store visibilityStore; audit AuditRecorder }
  func NewVisibility(store visibilityStore, audit AuditRecorder) *Visibility
  func (v *Visibility) Set(ctx context.Context, serverID, actorID string, show bool) error  // grava auditoria só se mudou
  func NewHandler(ranking *Service, visibility *Visibility, perms Permissions) *Handler
  func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc)
  ```
  Rotas: `GET /server-ranking` (`h.Ranking`), `GET /servers/:id/ranking-visibility` (`h.GetVisibility`, só membro → 403 `you are not a member of this server`), `PUT /servers/:id/ranking-visibility` (`h.SetVisibility`, body `{"show": bool}` obrigatório → 400 sem ele; `Require(..., permission.ManageServer)`, erro mapeado por `permission.HTTPError` como `server.respondPermission`). Respostas: `{"show": bool}`; rank com `entries`/`mine` nunca `null`.
  Auditoria: `audit.Event{ServerID, ActorID, Action: audit.ServerUpdate, TargetType: audit.TargetServer, TargetID: serverID, Changes: audit.Diff(nil, "show_in_ranking", before, show)}`.

- [ ] **Step 1: Testes que falham** (httptest + fakes, como `serverlevel/handler_test.go`):
  - `TestRankingJSONSemDadosDoOculto`: JSON cru da linha oculta de não membro não contém o nome nem o id do servidor (`strings.Contains` no body) — Review Focus 1.
  - `TestRankingListasNuncaNull`: store vazio → `"entries":[]` e `"mine":[]`.
  - `TestGetVisibilityNaoMembro403`, `TestGetVisibilityMembro200`.
  - `TestSetVisibilitySemPermissao403`: `Require` devolve erro de permissão → status de `permission.HTTPError`.
  - `TestSetVisibilityBodyInvalido400`.
  - `TestSetVisibilityGravaAuditoriaSoQuandoMuda`: before true → show false grava 1 evento; true → true grava 0.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** handler/rotas/`Visibility` e `wire_server_ranking.go` (`serverranking.NewRepository(a.db)` usado por Service e Visibility; `a.route(func(_ *gin.Engine, api *gin.RouterGroup){ serverranking.Routes(api, handler, a.authMiddleware) })`).
- [ ] **Step 4: Rodar e ver passar**; `go build ./... && go vet ./...`.
- [ ] **Step 5: Commit** `feat(ranking): rotas do rank de servidores e da visibilidade`

### Task 4: Aba Servidores no Rank global (desktop/web)

**Files:**
- Create: `frontend/src/renderer/src/features/ranking/api/serverRanking.ts`
- Create: `.../features/ranking/store/serverRankingStore.ts`
- Create: `.../features/ranking/lib/serverRanking.ts`
- Create: `.../features/ranking/components/ServerPodiumCard.tsx`, `ServerRankRow.tsx`, `ServerAvatar.tsx`, `MyServersBar.tsx`, `RankingTabs.tsx`
- Create: `.../features/ranking/pages/ServerRankingView.tsx`
- Modify: `.../features/ranking/pages/Ranking.tsx` (só o componente `Ranking` padrão: escolhe a aba; `RankingView` fica igual)
- Test: `lib/serverRanking.test.ts`, `store/serverRankingStore.test.ts`, `pages/ServerRankingView.test.tsx`, `pages/Ranking.test.tsx` (acrescentar casos)

**Interfaces:**
- Produces:
  ```ts
  export interface ServerRankingEntry { position: number; server_id: string; name: string; icon_url: string | null; hidden: boolean; is_member: boolean; member_count: number; level: number; xp: number }
  export interface MyServerRank { server_id: string; name: string; icon_url: string | null; position: number; level: number; xp: number }
  export interface ServerRanking { entries: ServerRankingEntry[]; mine: MyServerRank[] }
  export function fetchServerRanking(limit = 100): Promise<ServerRanking>          // GET /server-ranking?limit=
  export const useServerRankingStore  // { ranking, loading, error, fetch } igual a rankingStore; erro 'Não foi possível carregar o rank de servidores.'
  export type RankingTab = 'pessoas' | 'servidores'
  export function rankingTabFromSearch(search: string): RankingTab                // ?aba=servidores → 'servidores'; resto → 'pessoas'
  export const SERVER_RANKING_PATH = '/ranking?aba=servidores'
  export function serverEntryKey(e: ServerRankingEntry): string                    // server_id || `oculto-${position}`
  export function splitServerRanking(entries): { podium: ServerRankingEntry[]; rest: ServerRankingEntry[] }  // como splitRanking
  ```
- [ ] **Step 1: Testes que falham:**
  - `rankingTabFromSearch('?aba=servidores') === 'servidores'`; `''` e `'?aba=x'` → `'pessoas'`.
  - `serverEntryKey` de duas linhas ocultas (posições 3 e 6) → `'oculto-3'` e `'oculto-6'` (Review Focus 2).
  - `ServerRankingView`: linha oculta mostra `Servidor oculto` e não mostra `<img>`; vazio → `Nenhum servidor no rank ainda.`; `mine` com 2 itens → barra com `Salinha · 2º`.
  - `Ranking.test.tsx`: sem `?aba` mostra a aba Pessoas com o conteúdo de hoje (os testes atuais continuam passando); tablist com `aria-selected`; clicar em Servidores troca a URL para `?aba=servidores`; setas ←/→ trocam a aba.
- [ ] **Step 2: Rodar e ver falhar.** `cd frontend && npx vitest run src/renderer/src/features/ranking`
- [ ] **Step 3: Implementar.** `Ranking` lê a aba de `useSearchParams` (react-router); aba Pessoas renderiza o `RankingView` atual sem mudança; cabeçalho ganha `RankingTabs`. Oculto: `EyeOffIcon` em quadrado `bg-accent`, nome em itálico `text-secondary`. Sem `fetch` da aba que não está aberta.
- [ ] **Step 4: Rodar e ver passar**; `yarn typecheck`.
- [ ] **Step 5: Commit** `feat(ranking): aba Servidores no rank global`

### Task 5: Seção "Rank global" nas configurações do servidor

**Files:**
- Create: `.../features/serverranking/api/rankingVisibility.ts`
- Create: `.../features/serverranking/components/RankingVisibilitySection.tsx`
- Modify: `.../features/servers/lib/serverSettingsNav.ts` (item `{ id: 'ranking', label: 'Rank global', anyOf: Perm.MANAGE_SERVER }` depois de `plugins`, antes de `level`; o tipo do id aceita `'ranking'`)
- Modify: `.../features/servers/components/ServerSettingsScreen.tsx` (import + `ranking: RankingVisibilitySection` no `SECTION_VIEW`)
- Test: `components/RankingVisibilitySection.test.tsx`, `features/servers/lib/serverSettingsNav.test.ts` (se existir; senão criar caso no teste de nav)

**Interfaces:**
- Produces:
  ```ts
  export function fetchRankingVisibility(serverId: string): Promise<{ show: boolean }>   // GET /servers/:id/ranking-visibility
  export function setRankingVisibility(serverId: string, show: boolean): Promise<{ show: boolean }>  // PUT
  ```
  A seção não recebe props (como `ServerLevelSection`): lê `useServerStore((s) => s.currentServer)` (só leitura).
- [ ] **Step 1: Testes que falham:** carrega e mostra o switch `role="switch"` com `aria-checked="true"`; clicar chama `setRankingVisibility(id, false)` e a prévia passa a `Servidor oculto`; erro no PUT volta o switch e mostra toast; `visibleServerSections(Perm.MANAGE_SERVER)` inclui `ranking`; sem a permissão, não.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** com os textos exatos da seção; switch acessível por teclado (Espaço/Enter), alvo ≥ 44 px no toque.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** `feat(ranking): opção de ocultar o servidor no rank global`

### Task 6: Anúncios reaproveitáveis + anúncio do rank (desktop/web) + ADR

**Files:**
- Create: `.../features/announcements/lib/seenAnnouncements.ts`, `lib/nextAnnouncement.ts`, `registry.ts`, `components/AnnouncementGate.tsx`
- Create: `.../features/ranking/components/ServerRankingAnnouncement.tsx`
- Modify: `frontend/src/renderer/src/app/App.tsx` (`idle={<AnnouncementGate fallback={<NameVoteGate />} />}`)
- Create: `docs/adr/0092-anuncios-unicos-no-aparelho.md` (conferir se 0092 continua livre)
- Test: `lib/seenAnnouncements.test.ts`, `lib/nextAnnouncement.test.ts`, `components/AnnouncementGate.test.tsx`, `ranking/components/ServerRankingAnnouncement.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface AnnouncementContentProps { onClose(): void; onOpen(path: string): void }
  export interface Announcement { id: string; Content: ComponentType<AnnouncementContentProps> }
  export const ANNOUNCEMENTS: readonly Announcement[]      // registry.ts; [{ id: 'rank-global-servidores', Content: ServerRankingAnnouncement }]
  export const SEEN_KEY = 'salinha.announcements.seen'
  export function readSeenAnnouncements(): string[]       // JSON inválido, não-array ou storage bloqueado → []
  export function markAnnouncementSeen(id: string): void  // falha do storage é engolida
  export function nextAnnouncement<T extends { id: string }>(list: readonly T[], seen: readonly string[]): T | null
  export default function AnnouncementGate({ fallback }: { fallback?: ReactNode }): React.JSX.Element | null
  ```
  `ServerRankingAnnouncement`: `Modal` de `shared/ui` com os textos exatos, pódio desenhado com tokens e `CrownIcon`; `Ver o rank` → `onOpen(SERVER_RANKING_PATH)`; `Entendi`, X, Esc e clique fora → `onClose()`. O gate grava visto em qualquer saída e navega com `router.navigate(path)`.
- [ ] **Step 1: Testes que falham:**
  - `nextAnnouncement([a,b], [])` → a; `([a,b], ['a'])` → b; `([a], ['a'])` → null; `([], [])` → null.
  - `readSeenAnnouncements` com `'{'`, `'"x"'`, e `localStorage.getItem` lançando → `[]`; `markAnnouncementSeen` com `setItem` lançando não lança (Review Focus 3).
  - Gate: com anúncio pendente mostra o título e não o fallback; `Entendi` grava `rank-global-servidores` e passa a mostrar o fallback; `Ver o rank` grava e navega para `/ranking?aba=servidores`.
  - `App`/`ReleaseGate`: com Novidades pendentes, o título do anúncio não aparece (Review Focus 4) — teste no gate do ReleaseGate com `idle`, usando o teste existente como base.
  - Responsivo: o conteúdo usa `flex-col-reverse sm:flex-row` nos botões, como `WhatsNewContent` (verificação visual em 360 px no Task 7).
- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/renderer/src/features/announcements src/renderer/src/features/ranking/components`
- [ ] **Step 3: Implementar**; no topo de `registry.ts`, o comentário de como lançar o próximo anúncio (componente de conteúdo + item na lista, id novo e estável).
- [ ] **Step 4: ADR** curto: contexto (avisos únicos de novidade), opções (aparelho / conta / item das Novidades), decisão (aparelho, vaga `idle` do ReleaseGate, ordem da lista), consequências (desktop e web veem cada um uma vez).
- [ ] **Step 5: Rodar e ver passar.**
- [ ] **Step 6: Commit** `feat(anuncios): anúncio único depois de atualizar, começando pelo rank de servidores`

### Task 7: Verificação do PR 1

- [ ] `node scripts/affected-tests.mjs pr` verde (vet/typecheck, estrutura, design, CRAP); se falhar algo fixo do Windows já conhecido, registrar a saída.
- [ ] Teste manual: `yarn dev:web` com backend local; aba Servidores, servidor oculto visto de uma conta não membro, switch na seção, anúncio aparecendo uma vez; DevTools em 360 px.
- [ ] Mostrar a saída ao usuário e pedir confirmação para push e PR (base `develop`).

---

## PR 2 — app Android (branch `feat/rank-global-servidores-app`, a partir da branch do PR 1)

### Task 8: Aba Servidores no RankingScreen do app

**Files:**
- Create: `mobile/src/features/ranking/api/serverRanking.ts`, `store/serverRankingStore.ts`, `lib/serverRanking.ts`, `components/ServerRankingList.tsx`, `components/RankingTabs.tsx`
- Modify: `mobile/src/features/ranking/components/RankingScreen.tsx` (182 linhas: só monta as abas e escolhe a lista; a lista de pessoas sai para `PeopleRankingList.tsx` para o arquivo encolher)
- Modify: `mobile/app/(app)/ranking.tsx` (lê `aba` de `useLocalSearchParams`)
- Test: `lib/serverRanking.test.ts`, `store/serverRankingStore.test.ts`, `components/RankingScreen.test.tsx` (acrescentar)

**Interfaces:** os mesmos tipos e funções do Task 4 (cópia adaptada, ADR 0021), com `RankingScreen({ initialTab }: { initialTab?: RankingTab })`.

- [ ] **Step 1: Testes que falham:** mesmos casos de lib do Task 4; tela: abas com `accessibilityRole="tab"` e `accessibilityState.selected`; linha oculta com `Servidor oculto`; aba Pessoas continua com os testes de hoje.
- [ ] **Step 2: Rodar e ver falhar.** `cd mobile && yarn test src/features/ranking`
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar**; `yarn typecheck`.
- [ ] **Step 5: Commit** `feat(mobile): aba Servidores no rank global`

### Task 9: Seção "Rank global" nas configurações do servidor no app

**Files:**
- Create: `mobile/src/features/serverranking/api/rankingVisibility.ts`, `components/RankingVisibilitySection.tsx`
- Modify: `mobile/src/features/servers/lib/serverSettingsNav.ts` (item `ranking`, igual ao desktop), `lib/appServerSettings.ts` (`'ranking'` em `APP_SERVER_SECTIONS`), `components/settings/ServerSettingsSectionScreen.tsx` (uma linha para `ranking`)
- Test: `components/RankingVisibilitySection.test.tsx`, teste de `appServerSettings`

**Interfaces:** `fetchRankingVisibility`/`setRankingVisibility` como no Task 5; `RankingVisibilitySection({ serverId }: { serverId: string })` com `Switch` do RN e `accessibilityLabel` do texto do switch.

- [ ] **Step 1: Testes que falham:** mesmos casos do Task 5.
- [ ] **Step 2–4:** falhar, implementar, passar.
- [ ] **Step 5: Commit** `feat(mobile): opção de ocultar o servidor no rank global`

### Task 10: Anúncios no app

**Files:**
- Create: `mobile/src/features/announcements/lib/seenAnnouncements.ts` (`expo-secure-store`, chave `salinha.announcements.seen`, assíncrono), `lib/nextAnnouncement.ts` (cópia), `registry.ts`, `components/AnnouncementHost.tsx`
- Create: `mobile/src/features/ranking/components/ServerRankingAnnouncement.tsx` (folha de baixo como o mockup do celular, botões empilhados com 44 px: `Entendi`, `Ver o rank`)
- Modify: `mobile/app/(app)/_layout.tsx` (monta `<AnnouncementHost />` depois do `BadgesModal`)
- Test: `lib/seenAnnouncements.test.ts`, `lib/nextAnnouncement.test.ts`, `components/AnnouncementHost.test.tsx`

**Interfaces:**
  ```ts
  export async function readSeenAnnouncements(): Promise<string[]>   // erro/JSON inválido → []
  export async function markAnnouncementSeen(id: string): Promise<void>
  export function AnnouncementHost(): React.JSX.Element | null       // não abre enquanto useAppUpdateStore status !== 'idle'
  ```
  `Ver o rank` → `router.push('/ranking?aba=servidores')`.
- [ ] **Step 1: Testes que falham:** `nextAnnouncement` (mesmos casos); seen corrompido → `[]`; host abre o anúncio pendente, `Entendi` grava e fecha; com atualização do APK em andamento (`status: 'downloading'`) não abre.
- [ ] **Step 2–4:** falhar, implementar, passar.
- [ ] **Step 5: Commit** `feat(mobile): anúncio do rank de servidores`

### Task 11: Verificação do PR 2

- [ ] `node scripts/affected-tests.mjs pr` verde.
- [ ] Teste no emulador (ver memória de QA mobile: build em D:, emulador + web): aba, oculto, seção, anúncio uma vez.
- [ ] Pedir confirmação para push e PR (base `develop`, avisando que depende do PR 1).
