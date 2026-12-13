# Apagar minhas mensagens: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa a tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** a pessoa apaga de uma vez as mensagens que enviou, escolhendo onde e de quando, em Configurações → Privacidade (desktop, web e Android).

**Arquitetura:** o domínio novo `backend/internal/messagepurge` lista alvos, conta e marca as mensagens com `expires_at = 1970-01-01` (sentinela) numa transação com trava por pessoa. O `message.ExpirySweeper`, que já existe, apaga e tira os anexos, sem publicar `message_delete` para as marcadas. Cada servidor afetado ganha uma linha `message.purge` no registro de auditoria. Desktop e Android têm uma feature `messagepurge` com a janela de alcance, confirmação por senha e progresso por polling.

**Stack:** Go 1.26 + Gin + pgx (Postgres); React + Zustand + Tailwind v4 (Vitest); Expo/React Native (Jest).

**Spec:** [docs/superpowers/specs/2026-12-13-apagar-minhas-mensagens-design.md](../specs/2026-12-13-apagar-minhas-mensagens-design.md) · ADR [0095](../../adr/0095-limpeza-de-mensagens-pelo-apagador-das-temporarias.md)

## Restrições globais

- Branch `feat/apagar-minhas-mensagens` a partir de `origin/develop` (não trabalhar na branch atual da worktree). Commits em português, convencionais, **sem Co-Authored-By nem atribuição a IA**. **Commit, push e PR só com autorização do usuário.**
- CRAP ≤ 15 em toda função tocada (`node scripts/crap.mjs --files ...`). Nenhum arquivo tocado acima de 400 linhas cresce. Nada de campo novo em `chatStore`/`serverStore`/`callStore`.
- Sem dependência nova. Nada do nome do app de referência em código, docs, branch ou commit.
- UI só com `shared/ui` (`Modal`, `Button`, `CloseButton`, ícones de `shared/ui/icons`), tokens e `focus-ring`. **Nada do azul `#5865f2`/`bg-brand`:** o chip selecionado usa `bg-selected` + `border-strong`, e o botão final é `variant="danger"`, como em Excluir conta. Precisa passar em `node scripts/check-design.mjs`.
- Responsivo de 360 px a telas largas; alvos de toque ≥ 40 px; teclado (Tab, Enter/Espaço, Esc).
- Sentinela: `message.PurgeMark = time.Date(1970, 1, 1, 0, 0, 0, 0, time.UTC)`. Lote de marcação: 5000.
- Textos: **exatamente** os da tabela "Textos aprovados" da spec. Plural e singular estão em `purgeScope` (Tarefa 6). Números no formato pt-BR (`4.500`).
- Postgres de teste: `TEST_DATABASE_URL` (Docker `concord-postgres`, ver memória do slowmode). Os testes `_db_test.go` pulam sem ele.

## Foco da revisão

1. **Alcance vazado:** marcar mensagem de outra pessoa, de fora do servidor/DM escolhido ou de canal de sistema. Os testes de repositório (Tarefa 4) cobrem cada filtro com mensagens "vizinhas" que não podem ser tocadas.
2. **Temporária comum confundida com limpeza:** uma temporária vencida e ainda não apagada não pode contar no progresso, causar 409 nem perder o `message_delete`. Teste na Tarefa 1 e na Tarefa 4.
3. **Dois POSTs ao mesmo tempo** (duas abas): um passa, o outro recebe 409. Teste de concorrência na Tarefa 4.
4. **Contagem zero / `target_id` de servidor ou DM sem mensagens dela, ou que nem existe:** 0 mensagens, botão desligado, POST devolve 400 `empty_scope` e não grava auditoria. Testes nas Tarefas 5 e 7.
5. **Reabrir a janela no meio da limpeza ou depois de reiniciar o backend** (sem `total` na memória): a janela abre no progresso e mostra "faltam X". Testes nas Tarefas 5 e 7.

---

### Tarefa 0: branch e docs

- [ ] `git fetch origin && git switch -c feat/apagar-minhas-mensagens origin/develop`, levando os dois arquivos não rastreados (spec e ADR 0095).
- [ ] Adicionar a linha do ADR 0095 em `docs/adr/README.md`, no formato das vizinhas.
- [ ] Commit (com autorização): `docs: spec e ADR 0095 de apagar minhas mensagens`.

### Tarefa 1: apagador ignora o evento das mensagens da limpeza

**Arquivos:**
- Modificar: `backend/internal/message/expiry.go` (constante, campo, `RunOnce`), `backend/internal/message/expiry_repository.go` (`DeleteExpired`)
- Testes: `backend/internal/message/expiry_test.go`, `backend/internal/message/expiry_sweep_db_test.go`

**Interfaces:**
- Produz: `message.PurgeMark time.Time` (var exportada) e o campo `ExpiredMessage.Purged bool`.

- [ ] **Teste unitário** `TestSweeperNaoPublicaMensagemDaLimpeza` em `expiry_test.go`: lote com `{ID:"m1", ConversationID:"c1", AttachmentIDs:["a1"], Purged:true}` e `{ID:"m2", ConversationID:"c1"}`. Esperado: `files.removed == ["a1"]` e `pub.deleted` só com o evento de `m2` (`Expired: true`).
- [ ] **Teste de banco** `TestDeleteExpiredMarcaPurged` em `expiry_sweep_db_test.go`: uma mensagem com `expires_at = PurgeMark` e outra com `now-1min`. Esperado: `DeleteExpired` devolve a primeira com `Purged:true`, a segunda com `Purged:false`, e a da sentinela vem primeiro.
- [ ] Rodar `go test ./internal/message -run 'Sweeper|DeleteExpired'`: FAIL (campo não existe).
- [ ] Implementar. Em `due`, selecionar `expires_at`. Devolver `(due.expires_at = $3) AS purged`, com `$3 = PurgeMark`. Em `RunOnce`, `if !m.Purged { s.publishDelete(...) }`, mantendo `removeFiles` sempre.
- [ ] Rodar de novo: PASS. Medir o CRAP de `RunOnce`.
- [ ] Commit: `feat(mensagens): apagador não avisa as mensagens marcadas pela limpeza`.

### Tarefa 2: ação `message.purge` no registro de auditoria (backend)

**Arquivos:** modificar `backend/internal/audit/model.go`; teste em `backend/internal/audit/changes_test.go` (ou no teste que já cobre `ValidAction`).

**Interfaces:** produz `audit.MessagePurge Action = "message.purge"`, incluída em `Actions` logo depois de `MessageUnpin`.

- [ ] Teste: `ValidAction("message.purge") == true`. FAIL, implementar, PASS.
- [ ] Commit junto com a Tarefa 5 ou sozinho: `feat(auditoria): ação de mensagens apagadas em lote`.

### Tarefa 3: alcance (puro)

**Arquivos:** criar `backend/internal/messagepurge/model.go` e `scope.go`; teste `scope_test.go`.

**Interfaces (produz):**
```go
type Where string // WhereAll "all", WhereDMs "dms", WhereDM "dm", WhereServer "server"
type Since string // Since1h "1h", Since24h "24h", Since7d "7d", Since30d "30d", SinceAll "all"
type Scope struct { Where Where; TargetID string; Since Since }
var ErrInvalidScope = errors.New("alcance inválido")
func (s Scope) Validate() error             // ErrInvalidScope: where/since fora da lista; dm/server sem TargetID (UUID válido); all/dms com TargetID
func (s Scope) Cutoff(now time.Time) *time.Time // nil para SinceAll
type Target struct { ID string `json:"id"`; Name string `json:"name"`; IconURL *string `json:"icon_url"`; Left bool `json:"left,omitempty"`; IsGroup bool `json:"is_group,omitempty"` }
type Targets struct { Servers []Target `json:"servers"`; DMs []Target `json:"dms"` }
type MarkResult struct { Total int; PerServer map[string]int }
type Progress struct { Remaining int `json:"remaining"`; Total *int `json:"total,omitempty"` }
```

- [ ] `TestScopeValidate`, por tabela: válidos (`all/1h`, `dms/all`, `dm+uuid/7d`, `server+uuid/30d`) e inválidos (`where` vazio, `since` "2d", `dm` sem alvo, `server` com "abc", `all` com alvo).
- [ ] `TestScopeCutoff`: `1h` → `now-1h`, `24h` → `now-24h`, `7d` → `now-168h`, `30d` → `now-720h`, `all` → nil.
- [ ] FAIL → implementar → PASS → commit `feat(limpeza): alcance da limpeza de mensagens`.

### Tarefa 4: repositório

**Arquivos:** criar `backend/internal/messagepurge/repository.go`; teste `repository_db_test.go` (padrão `TEST_DATABASE_URL` de `accountdeletion/repository_db_test.go`).

**Interfaces (produz):**
```go
func NewRepository(db *pgxpool.Pool) *Repository
func (r *Repository) Targets(ctx context.Context, userID string) (Targets, error)
func (r *Repository) Count(ctx context.Context, userID string, s Scope, now time.Time) (int, error)
func (r *Repository) Mark(ctx context.Context, userID string, s Scope, now time.Time, batch int) (MarkResult, error) // ErrRunning se já houver marcadas
func (r *Repository) Remaining(ctx context.Context, userID string) (int, error)
var ErrRunning = errors.New("limpeza em andamento")
```
O filtro comum (`author_id`, `where`, `created_at >= cutoff`, `(expires_at IS NULL OR expires_at > now)`, `channel_id NOT IN canais com is_system`) fica num único construtor de SQL/args, usado por `Count` e por `Mark`. `Mark` faz `BEGIN` → `pg_advisory_xact_lock(hashtextextended('message-purge:'||$user, 0))` → `Remaining > 0 ⇒ ErrRunning` → laço `UPDATE messages SET expires_at = PurgeMark WHERE id IN (SELECT id … LIMIT batch) RETURNING channel_id` até devolver menos que `batch`, somando `PerServer` pelo `server_id` do canal → `COMMIT`. `Targets` traz servidores (com `Left` = sem linha em `server_members`) e conversas (`IsGroup`, nome/ícone do grupo ou do outro participante) em que há pelo menos uma mensagem dela fora de canal de sistema, sem contar as já marcadas.

Fixture: pessoas A e B; servidor S1 (A membro) com canal normal e canal de sistema; servidor S2 de onde A saiu; DM A-B; grupo A-B-C; mensagens de A e de B em cada lugar, com datas de 2 h e 10 dias atrás; uma temporária de A vencida (`now-1min`).

- [ ] `TestCountPorAlcance`: `all/all`, `dms/all`, `dm(A-B)/all`, `server(S1)/all` (sem o canal de sistema), `server(S1)/24h`. Contagens exatas; nada de B nem a temporária vencida.
- [ ] `TestMarkSoMarcaAlcance`: `Mark(server S2, all, batch=2)` marca exatamente as de A em S2 (o lote pequeno força o laço), `PerServer == {S2: n}`, mensagens de B e de A em outros lugares intactas.
- [ ] `TestMarkComLimpezaEmAndamento`: um segundo `Mark` devolve `ErrRunning`.
- [ ] `TestMarkConcorrente`: dois `Mark` em goroutines: um retorna o resultado e o outro `ErrRunning`.
- [ ] `TestRemainingIgnoraTemporariaVencida`: antes de marcar, `Remaining == 0`, mesmo com a temporária vencida de A.
- [ ] `TestTargets`: S1 (`Left:false`) e S2 (`Left:true`) aparecem; servidor só com mensagem de A no canal de sistema não aparece; DM e grupo (`IsGroup:true`) aparecem.
- [ ] FAIL → implementar → PASS (`go test ./internal/messagepurge`) → CRAP → commit `feat(limpeza): contar, listar e marcar as mensagens da pessoa`.

### Tarefa 5: serviço, handler, rotas e ligação

**Arquivos:** criar `backend/internal/messagepurge/service.go`, `handler.go`, `routes.go`, `backend/cmd/wire_message_purge.go`; modificar `backend/cmd/wire_realtime.go` (chamar `a.wireMessagePurge(accountHandler)` ao lado de `wireAccountDeletion`). Testes: `service_test.go`, `handler_test.go`.

**Interfaces (produz):**
```go
type AuditRecorder interface { Record(ctx context.Context, e audit.Event) }
func NewService(repo repository, rec AuditRecorder, now func() time.Time) *Service
func (s *Service) Targets(ctx, userID) (Targets, error)
func (s *Service) Count(ctx, userID string, sc Scope) (int, error)
func (s *Service) Start(ctx, userID string, sc Scope) (int, error) // ErrInvalidScope, ErrEmptyScope, ErrRunning
func (s *Service) Progress(ctx, userID string) (Progress, error)
var ErrEmptyScope = errors.New("nenhuma mensagem nesse alcance")
func NewHandler(confirm passwordConfirmer, svc *Service) *Handler
func Routes(api *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc)
```
`Start`: valida → `Mark` → `Total == 0 ⇒ ErrEmptyScope` (sem auditoria) → um `audit.Event{ServerID, ActorID: user, Action: audit.MessagePurge, TargetType: audit.TargetMember, TargetID: user, Changes: []audit.Change{{Field:"count", After: n}}}` por entrada de `PerServer` → guarda o total num `map[userID]int` com mutex. `Progress`: `Remaining` + total da memória; com `Remaining == 0`, apaga o total do mapa. Rotas: `GET …/targets`, `GET …/count?where&target_id&since`, `POST /users/me/message-purge`, `GET …/progress`, todas com `authMiddleware`, e o POST com `http.MaxBytesReader` de 4 KiB como em `accountdeletion`. Respostas: POST `202 {total}`; `400 {code:"invalid_scope"}`, `400 {code:"confirm_required"}`, `400 {code:"empty_scope"}`, `409 {code:"purge_running"}`. Senha errada fica com o `ConfirmPassword`. `count` com alcance inválido → 400 `invalid_scope`.

- [ ] `TestStartGravaAuditoriaPorServidor` (repo e recorder falsos): `PerServer {S1:3, S2:1}` ⇒ 2 eventos com as contagens certas; DM-only ⇒ 0 eventos.
- [ ] `TestStartVazioNaoGrava`: `Total 0` ⇒ `ErrEmptyScope`, nenhum evento.
- [ ] `TestProgressSemTotalNaMemoria`: um serviço novo com `Remaining 5` ⇒ `Progress{Remaining:5, Total:nil}`; depois de `Start` com total 8 ⇒ `Total=8`; com `Remaining 0` o total sai do mapa.
- [ ] Handler: `TestPostSemConfirm` (400 `confirm_required`, sem chamar a senha), `TestPostSenhaErrada` (o confirmador falso responde 403 e o serviço não é chamado), `TestPostEmAndamento` (409 `purge_running`), `TestPostVazio` (400 `empty_scope`), `TestPostOK` (202 `{"total":312}`), `TestCountInvalido` (400).
- [ ] FAIL → implementar → PASS → `go build ./... && go vet ./...` → CRAP → commit `feat(limpeza): endpoints de apagar minhas mensagens`.

### Tarefa 6: desktop, camada de dados e auditoria

**Arquivos:** criar `frontend/src/renderer/src/features/messagepurge/api/messagePurge.ts`, `lib/purgeScope.ts` (+ `purgeScope.test.ts`); modificar `features/auditlog/api/auditLog.ts` (união `AuditAction`), `features/auditlog/lib/auditActions.ts` (+ teste).

**Interfaces (produz):**
```ts
export type PurgeWhere = 'all' | 'dms' | 'dm' | 'server'
export type PurgeSince = '1h' | '24h' | '7d' | '30d' | 'all'
export interface PurgeScope { where: PurgeWhere; targetId?: string; since: PurgeSince }
export interface PurgeTarget { id: string; name: string; icon_url: string | null; left?: boolean; is_group?: boolean }
export interface PurgeTargets { servers: PurgeTarget[]; dms: PurgeTarget[] }
export interface PurgeProgress { remaining: number; total?: number }
getPurgeTargets(): Promise<PurgeTargets>
countPurge(scope: PurgeScope): Promise<number>
startPurge(scope: PurgeScope, password: string): Promise<number>   // body {where, target_id, since, password, confirm: true}
getPurgeProgress(): Promise<PurgeProgress>
// lib
WHERE_OPTIONS: { id: PurgeWhere; label: string }[]  // Tudo · Todas as DMs · Uma DM · Um servidor
SINCE_OPTIONS: { id: PurgeSince; label: string }[]  // Última hora · 24 horas · 7 dias · 30 dias · Desde sempre
needsTarget(where): boolean; isScopeComplete(scope): boolean; scopeQuery(scope): string
countLabel(n): string      // "4.500 mensagens" | "1 mensagem"
confirmLabel(n): string    // "Apagar 4.500 mensagens" | "Apagar 1 mensagem"
progressText(done, total?): string // "120 de 312" | sem total: "faltam 192"
doneToast(n): string       // "Pronto, 312 mensagens apagadas." | "Pronto, 1 mensagem apagada."
```
Frase da contagem na janela: `<strong>{countLabel(n)}</strong>` + `serão apagadas, com os anexos. Elas somem para todo mundo e não dá para desfazer.` (singular: `será apagada`). Auditoria: `'message.purge': { label: 'Mensagens apagadas em lote', tone: 'delete', sentence: (e) => '{a} apagou ' + countLabel(n) + (n === 1 ? ' própria' : ' próprias') }`, com `n` vindo de `changeOf(e,'count')?.after`. Fica no grupo "Mensagens".

- [ ] Testes de `purgeScope`: plural/singular e `4.500` em cada função; `scopeQuery({where:'server',targetId:'x',since:'7d'}) === 'where=server&target_id=x&since=7d'`; `isScopeComplete` falso para `dm` sem alvo.
- [ ] Teste de auditoria: `text({action:'message.purge', changes:[{field:'count',after:4500}]}) === '@Fulano apagou 4.500 mensagens próprias'`.
- [ ] FAIL → implementar → `npx vitest run src/renderer/src/features/messagepurge src/renderer/src/features/auditlog` PASS → commit `feat(limpeza): dados e auditoria da limpeza no desktop`.

### Tarefa 7: desktop, janela e seção

**Arquivos:** criar `features/messagepurge/components/HistorySection.tsx`, `PurgeMessagesModal.tsx`, `PurgeTargetPicker.tsx`, `PurgeProgress.tsx`, `hooks/usePurgeCount.ts`, `hooks/usePurgeProgress.ts` (+ testes `PurgeMessagesModal.test.tsx`); modificar `features/settings/components/sections/PrivacySection.tsx` (só montar `<HistorySection />` como última `<section>`).

**Comportamento:**
- `HistorySection`: título "Histórico" (`SectionHeader`), descrição e um botão `danger` "Apagar minhas mensagens", no mesmo layout de `ActionRow` de `AccountDangerZone`.
- `PurgeMessagesModal` (`Modal`, título "Apagar minhas mensagens"): ao abrir chama `getPurgeProgress`; com `remaining > 0`, mostra direto `PurgeProgress`. Fora isso: chips de "Onde" e "De quando" (`button` com `aria-pressed`); `PurgeTargetPicker` quando `needsTarget`, com o sufixo "· você saiu" nos `left`; contagem por `usePurgeCount` (debounce de 300 ms; zero ⇒ "Nenhuma mensagem sua nesse alcance."); campo "Senha atual" + caixa "Entendo que não dá para desfazer."; botão `danger` `confirmLabel(n)`, ligado só com alcance completo, n > 0, senha preenchida e caixa marcada. Erros: 403 `wrong_password` ⇒ "Senha incorreta."; 409 ⇒ "Já tem uma limpeza em andamento." e vai para o progresso; 400 `empty_scope` ⇒ volta a contagem.
- `PurgeProgress`: barra + "Apagando suas mensagens…" + `progressText` + "Pode levar alguns minutos; dá para fechar esta janela." `usePurgeProgress` faz polling a cada 3 s enquanto montado. Ao chegar em `remaining 0`, mostra `showToast.success(doneToast(total))`, chama `useChatStore.getState().resyncAfterReconnect()` (recarrega as salas abertas) e fecha.
- Responsivo: abaixo de `sm` o `Modal` já ocupa a largura; botões `min-h-10`, `flex-wrap`; os chips quebram linha.

- [ ] Testes (Vitest + Testing Library, API mockada): botão desligado com contagem 0 e com a caixa desmarcada; habilita com tudo preenchido; abre no progresso se `remaining > 0`; mostra "faltam X" sem `total`; 403 mostra "Senha incorreta."; trocar "Onde" para "Um servidor" mostra a lista com "você saiu".
- [ ] FAIL → implementar → PASS → `yarn typecheck` → `node scripts/check-design.mjs` → CRAP → commit `feat(limpeza): apagar minhas mensagens nas configurações`.

### Tarefa 8: Android

**Arquivos:** criar `mobile/src/features/messagepurge/{api/messagePurge.ts, lib/purgeScope.ts, components/HistorySection.tsx, components/PurgeMessagesSheet.tsx, components/PurgeTargetPicker.tsx, components/PurgeProgress.tsx, hooks/usePurgeCount.ts, hooks/usePurgeProgress.ts}` (a lógica e a API são cópia adaptada das Tarefas 6 e 7); modificar `mobile/src/features/settings/components/privacy/PrivacySection.tsx` (montar `HistorySection`) e `mobile/src/features/auditlog/lib/auditActions.ts` (+ tipo `AuditAction` em `mobile/src/features/auditlog/api/auditLog.ts`).

**Comportamento:** igual ao desktop, numa `ModalSheet` (de `mobile/src/shared/ui`), com os botões em largura total e "Cancelar" abaixo do principal, usando `Button variant="danger"`. Ao terminar: toast e fechar (sem recarregar a sala: a tela de chat recarrega quando é aberta de novo, decisão minha).

- [ ] Testes Jest: os mesmos de `purgeScope` e da frase de auditoria; `PurgeMessagesSheet` com botão desligado/ligado, abrindo no progresso e mostrando "Senha incorreta."
- [ ] FAIL → implementar → `yarn test` e `yarn typecheck` em `mobile/` PASS → commit `feat(mobile): apagar minhas mensagens no app`.

### Tarefa 9: verificação final

- [ ] `node scripts/affected-tests.mjs pr` verde (guardar a saída).
- [ ] Manual (backend local + 2 contas; ver "Verificação de ponta a ponta" da spec): A limpa "Um servidor / 7 dias"; B, com o canal aberto, ainda vê; ao trocar de canal, as mensagens sumiram e as respostas de B ficam com a citação "mensagem original apagada"; depois de ~1 min os anexos dão 404; o registro de auditoria mostra "A apagou N mensagens próprias". Repetir na web a 360 px e no Android.
- [ ] Pedir autorização para push e PR (`feat(limpeza): apagar minhas mensagens`, base `develop`, assignee hugoemannuel, `Closes #782`).
