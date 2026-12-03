# Campanha de apoio por Pix + badge "Coração da Salinha": plano de implementação

> Registro histórico: o plano foi executado com o Mercado Pago; depois o provedor virou a AbacatePay (ver o topo da spec e o ADR 0078).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** campanha de apoio por Pix (Mercado Pago) com confirmação automática, ranking só de posições e a badge mítica "Coração da Salinha" para o top 10 no fechamento.

**Architecture:** módulo novo `backend/internal/apoio` (molde: `internal/namevote`) com a interface `PixProvider`, implementada por `internal/platform/mercadopago` (`net/http`). A badge segue o molde de `top10`/`batismo` em `internal/badge`. No cliente, a feature `features/apoio` (molde: `features/namevote`) com um ícone na barra lateral e um modal em passos.

**Tech Stack:** Go 1.26 + Gin + pgx + Postgres, migrations SQL; React + Zustand + Tailwind v4 (Electron/web); Vitest; `go test`.

**Spec:** `docs/superpowers/specs/2026-12-02-apoio-coracao-design.md` · ADR `docs/adr/0078-pagamento-pix-abacatepay.md`

## Global Constraints

- Sem dependência nova em `go.mod`/`package.json` (AGENTS.md, regra 7).
- CRAP ≤ 15 em toda função tocada; arquivo tocado com mais de 400 linhas sai menor. Não adicionar campos a `callStore`/`chatStore`/`serverStore`.
- Código, comentários, UI e commits em português; commits convencionais; **nenhuma** atribuição de IA. Commit só com o ok do usuário.
- Chave da campanha: `coracao-2026`. Valores: mínimo 200 e máximo 100000 centavos. Pix vale 30 min. Até 3 pendentes por pessoa. Vagas: 10.
- Variáveis: `APOIO_ATE` (Variables, RFC 3339 com fuso); `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` (Secrets). Nunca logar nem imprimir esses valores.
- Valores de outras pessoas **nunca** saem na API nem em evento WS. Só a própria soma (`my_total_cents`) e a DM ao time tech levam valores.
- Só conta real doa: `NOT is_bot AND NOT is_guest AND email_verified_at IS NOT NULL`.
- UI: ícones de `shared/ui/icons`, `Button`/`IconButton`/`CloseButton`, tokens, `focus-ring`; funciona de 360 px a telas largas.
- Textos: exatamente os da seção "Textos" da spec (aprovados).
- Mobile (`mobile/`) fora do escopo.

## Review Focus

1. **Webhook repetido ou fora de ordem** (MP manda `approved` duas vezes, ou `refunded` antes de o `approved` ser processado): confirma uma vez só, sem DM duplicada, e o status final é o do `GetPayment`. Teste em Task 5.
2. **Pix pago depois de expirar no nosso lado** (pessoa paga aos 31 min): o MP aprova, então a doação conta como aprovada mesmo com `expira_em` passado. Teste em Task 5.
3. **Pix aprovado antes do fechamento, mas o webhook chega depois** (`pago_em` < `APOIO_ATE` e chegada > `APOIO_ATE`): entra na soma final, porque o fechamento reconfere as pendentes e o ranking usa `pago_em`. Teste em Task 6.
4. **Webhook forjado**: assinatura inválida dá 401; assinatura válida para um pagamento cujo `external_reference` ou valor não bate não confirma nada. Testes em Tasks 2 e 7.
5. **Campanha desligada depois de fechar** (`MP_ACCESS_TOKEN` removido): `GET /api/apoio` ainda devolve `closed` com o top 10 final. Teste em Task 7.

---

### Task 1: Refactor estrutural do parse de data do `.env`

**Files:**
- Create: `backend/cmd/env_time.go`, `backend/cmd/env_time_test.go`
- Modify: `backend/cmd/wire_namevote.go`

**Interfaces:**
- Produces: `envTime(name, raw string) *time.Time` (nil sem valor ou inválido, com log `"<NAME> inválida (%q): desligada"`).

- [ ] Teste `TestEnvTime`: `""` → nil; `"2026-12-31T23:59:00-03:00"` → hora certa; `"amanhã"` → nil.
- [ ] Rodar `go test ./cmd -run TestEnvTime` → FAIL (não definido).
- [ ] Mover `nameVoteEndsAt` para `envTime` e trocar a chamada em `wire_namevote.go`.
- [ ] Rodar `go test ./cmd` → PASS.
- [ ] Commit `refactor: parse de data do .env compartilhado entre as campanhas`.

### Task 2: Cliente do Mercado Pago

**Files:**
- Create: `backend/internal/platform/mercadopago/client.go`, `signature.go`, `client_test.go`, `signature_test.go`

**Interfaces:**
- Produces:
  - `New(token string) *Client` e `NewWithBase(token, baseURL string, hc *http.Client) *Client` (testes usam `httptest`).
  - `type PixRequest struct { AmountCents int; Description, ExternalRef, PayerEmail, IdempotencyKey string; ExpiresAt time.Time }`
  - `type PixCharge struct { PaymentID, QRCode, QRBase64 string }`
  - `type Payment struct { ID, Status, ExternalRef string; AmountCents int; ApprovedAt *time.Time }`
  - `(*Client) CreatePix(ctx, PixRequest) (PixCharge, error)` faz `POST /v1/orders` (API de Orders) com `type: "online"`, `processing_mode: "automatic"`, `total_amount` em reais (string), `external_reference`, `payer.email` e `transactions.payments[0]` = `{amount, payment_method: {id: "pix", type: "bank_transfer"}, expiration_time: "PT30M"}`, cabeçalho `X-Idempotency-Key` e `Authorization: Bearer`. Lê o `id` da order e `transactions.payments[0].payment_method.{qr_code,qr_code_base64}`. Conferir os nomes dos campos na doc oficial da Orders API antes de escrever o teste.
  - `(*Client) GetPayment(ctx, id string) (Payment, error)` faz `GET /v1/orders/{id}`. O `Status` é o da order (`processed` = pago; `action_required` = pendente; `expired`, `canceled`, `refunded`); `ApprovedAt` vem do pagamento da order.
  - `VerifySignature(secret, xSignature, xRequestID, dataID string) bool`: monta o manifesto `id:<dataID minúsculo>;request-id:<xRequestID>;ts:<ts>;` (pule a parte ausente, como na doc do MP), calcula HMAC-SHA256 em hex e compara com `v1` usando `hmac.Equal`.

- [ ] Testes: `TestCreatePixMandaCamposEDevolveQR` (confere método, path, cabeçalhos, `transaction_amount` 25.0 para 2500 centavos, `external_reference`); `TestGetPaymentConverteValorEStatus` (12.5 → 1250, `date_approved` → `ApprovedAt`); `TestErroHTTPNaoVazaToken` (resposta 401 → erro cuja mensagem não contém o token); `TestVerifySignature` (assinatura válida → true; `v1` trocado, `ts` ausente ou segredo errado → false).
- [ ] Rodar `go test ./internal/platform/mercadopago` → FAIL.
- [ ] Implementar com timeout de 10 s no `http.Client` padrão.
- [ ] Rodar → PASS. Commit `feat(apoio): cliente Pix do Mercado Pago`.

### Task 3: Migration e badge "coracao"

**Files:**
- Create: `backend/migrations/0002NN_apoio.up.sql` / `.down.sql` (NN = próximo livre na `origin/develop`; conferir com `node scripts/check-migrations.mjs`), `backend/internal/badge/coracao.go`, `coracao_repository.go`, `coracao_test.go`
- Modify: `backend/internal/badge/catalog.go` (unidade), `catalog_base.go` (categoria logo depois de `batismo`), `evaluate.go` (campo `CoracaoRank int64` em `Stats` + `valueFns["coracao"]`), `repository.go` (subquery na consulta de `Stats`), `hidden.go` (como `batismo`), `public.go` (posição pública), `service.go` (método no `store`), `hidden_test.go`

**Interfaces:**
- Migration: `apoio_campanhas (campanha TEXT PK, fechada_em TIMESTAMPTZ NOT NULL)`; `apoio_doacoes` como na spec (`user_id` com `ON DELETE SET NULL`, `CHECK (valor_centavos BETWEEN 200 AND 100000)`, `CHECK (status IN ('pending','approved','refunded','expired'))`, índice `(campanha, status, user_id)`); `badge_coracao (campanha TEXT, posicao INT CHECK (posicao BETWEEN 1 AND 10), user_id UUID REFERENCES users ON DELETE CASCADE, PRIMARY KEY (campanha, posicao), UNIQUE (campanha, user_id))`.
- Unidade: `UnitSupportRank = "support_rank"`.
- Categoria: `Key "coracao"`, `Name "Coração da Salinha"`, `Description "Esteve entre os 10 que mais apoiaram a Salinha. Sem gente assim, ela não existiria."`, um tier `{"Coração da Salinha", 1, RarityMythic}`, `Exclusive: true`.
- `CoracaoRank` = posição em `badge_coracao` (qualquer campanha; menor posição). O valor é a posição. Se não houver linha, o valor é 0 e o badge some (`Exclusive`).
- Produces: `(*Service) SetCoracao(ctx context.Context, campaign string, ranked []string) (gained, lost []string, err error)`. Numa transação, troca as linhas da campanha pela lista na ordem (posição = índice+1, no máximo 10), devolve quem entrou e quem saiu e chama `Refresh` para os dois grupos e para quem só mudou de posição.

- [ ] Testes: `TestCoracaoNoCatalogo` (nome, descrição, mítico, exclusivo, unidade); `TestCoracaoValorEhPosicao`; `TestCoracaoPosicaoPublica` (`publicValue` devolve a posição); `TestSetCoracaoTrocaGanhaPerde` (repo fake: [a,b] → [a,c] dá ganhou=[c], perdeu=[b] e Refresh em a, b, c); `TestSetCoracaoCortaEm10`; ajustar `hidden_test.go` (não conta para todos).
- [ ] Rodar `go test ./internal/badge` → FAIL.
- [ ] Implementar e aplicar a migration no Postgres de teste (`TEST_DATABASE_URL`, Docker `concord-postgres`).
- [ ] Rodar `go test ./internal/badge` → PASS. Commit `feat(badges): badge mítica Coração da Salinha`.

### Task 4: Domínio `apoio`: modelo e regras puras

**Files:**
- Create: `backend/internal/apoio/model.go`, `rules.go`, `rules_test.go`

**Interfaces:**
- Produces:
  - Constantes `CampaignKey = "coracao-2026"`, `MinCents = 200`, `MaxCents = 100000`, `ChargeTTL = 30 * time.Minute`, `MaxPending = 3`, `Slots = 10`; status `StatusPending/Approved/Refunded/Expired`.
  - Erros `ErrDisabled, ErrClosed, ErrInvalidAmount, ErrNotEligible, ErrTooManyPending, ErrNotFound`.
  - `Donation{ID, Campaign, UserID string; AmountCents int; Status, PaymentID, QRCode, QRBase64 string; ExpiresAt, CreatedAt time.Time; PaidAt *time.Time}`.
  - `Total{UserID string; TotalCents int; ReachedAt time.Time}`.
  - `RankEntry{UserID, Username, DisplayName, AvatarURL string; Position int}` (JSON `user_id, username, display_name, avatar_url, position`).
  - `View{Open, Closed bool; EndsAt *time.Time; Top []RankEntry; MyPosition, MyTotalCents int; CanDonate bool; Blocked string}` (JSON `open, closed, ends_at, top, my_position, my_total_cents, can_donate, blocked`). `Blocked` vale `""`, `"email"`, `"guest"` ou `"bot"`.
  - `ChargeView{ID string; AmountCents int; QRCode, QRBase64 string; ExpiresAt time.Time; Status string; Position int}`.
  - `ValidAmount(cents int) error`, `Rank(t []Total) []Total` (soma desc, `ReachedAt` asc, `UserID` asc), `MapStatus(mp string) string` (status da order: `processed`→approved; `refunded`, `charged_back`→refunded; `canceled`, `cancelled`, `failed`, `expired`→expired; o resto → pending), `PositionOf(ranked []Total, userID string) int` (0 = sem doação).

- [ ] Testes de tabela para as quatro funções, incluindo 199/200/100000/100001 centavos, empate decidido por `ReachedAt` e `charged_back` virando refunded.
- [ ] FAIL → implementar → PASS. Commit `feat(apoio): regras da campanha (valores, ranking, status)`.

### Task 5: Repositório e serviço: doar e confirmar

**Files:**
- Create: `backend/internal/apoio/repository.go`, `repository_db_test.go`, `service.go`, `service_test.go`, `confirm.go`, `confirm_test.go`, `fakes_test.go`

**Interfaces:**
- Consumes: Task 4; `badge.(*Service).SetCoracao` (Task 3) pela interface abaixo.
- Produces:
  - `PixProvider { CreateCharge(ctx, ChargeRequest) (ChargeResult, error); GetPayment(ctx, id string) (ProviderPayment, error) }`, com `ChargeRequest{AmountCents int; ExternalRef, PayerEmail string; ExpiresAt time.Time}`, `ChargeResult{PaymentID, QRCode, QRBase64 string}` e `ProviderPayment{ID, Status, ExternalRef string; AmountCents int; ApprovedAt *time.Time}`.
  - `Publisher { BroadcastAll(event []byte); SendToUser(userID string, event []byte) }`, `Notifier { Notify(ctx, userID, text string) error }`, `BadgeSetter { SetCoracao(ctx, campaign string, ranked []string) (gained, lost []string, err error) }`.
  - `NewService(st store, pub Publisher, provider PixProvider /* nil = sem doações */, endsAt *time.Time, techIDs []string) *Service`, com `WithNotifier(Notifier)` e `WithBadge(BadgeSetter)`.
  - `(*Service) View(ctx, userID) (View, error)`; `Donate(ctx, userID string, cents int) (ChargeView, error)`; `Charge(ctx, userID, donationID string) (ChargeView, error)` (pendente: reconfere no provider); `Sync(ctx, paymentID string) error` (entrada do webhook).
  - Store (Postgres): `Eligibility(ctx, userID) (blocked, email string, err error)`, `CountPending`, `InsertDonation`, `Donation(ctx, id)`, `UpdateStatus(ctx, id, status string, paidAt *time.Time) (changed bool, err error)` (só muda se o status for diferente; idempotente), `Totals(ctx, campaign string, until *time.Time) ([]Total, error)` (só `approved`, `pago_em <= until` quando dado, só conta real, `ReachedAt = MAX(pago_em)`), `Profiles(ctx, ids []string) (map[string]RankEntry, error)`, `PendingSince`, `ClosedAt`, `MarkClosed(ctx, campaign, at) (bool, error)` (`INSERT ... ON CONFLICT DO NOTHING`), `Winners(ctx, campaign) ([]RankEntry, error)` (de `badge_coracao` + users).
- Eventos: `apoio:update` (broadcast) `{ "top": RankEntry[] }`; `apoio:paid` (para quem doou) `{ "id", "position" }`.
- Ordem do `Donate`: campanha aberta (provider ≠ nil, `endsAt` futuro) → `ValidAmount` → `Eligibility` → `CountPending < 3` → gerar id → `CreateCharge` (`ExternalRef` = id, `ExpiresAt` = agora + 30 min) → `InsertDonation`.
- O `Sync` busca `GetPayment`, acha a doação pelo `ExternalRef` e exige `AmountCents` igual. Depois aplica `MapStatus`, e o `UpdateStatus` com `changed` dispara os efeitos uma vez só. Na transição para approved: os dois eventos e a DM "Recebemos seu apoio…". Na transição para refunded: se a campanha está fechada, chama o reshuffle da Task 6.

- [ ] Testes do serviço (fakes): `TestDonateRecusaForaDaFaixa`, `TestDonateRecusaContaNaoReal` (os três motivos), `TestDonateLimiteDePendentes`, `TestDonateCampanhaFechadaOuSemProvider`, `TestSyncAprovaUmaVezSo` (dois Syncs → uma DM e um broadcast), `TestSyncIgnoraValorDiferente`, `TestSyncIgnoraReferenciaDesconhecida`, `TestSyncAprovaMesmoDepoisDeExpirarAqui` (Review Focus 2), `TestSyncForaDeOrdemFicaNoStatusDoProvider` (Review Focus 1), `TestViewNaoExpoeValoresDosOutros` (o JSON do `Top` não tem campo de valor), `TestViewMostraMinhaSomaEPosicao`.
- [ ] Testes de repo (`repository_db_test.go`, pulam sem `TEST_DATABASE_URL`): `Totals` exclui convidado, bot e sem e-mail, respeita `until` e desempata por `pago_em`; `UpdateStatus` idempotente; conta excluída deixa `user_id` nulo e some dos totais.
- [ ] FAIL → implementar → PASS (`go test ./internal/apoio`). Commit `feat(apoio): doar por Pix e confirmar pelo provedor`.

### Task 6: Fechamento e estorno depois de fechar

**Files:**
- Create: `backend/internal/apoio/close.go`, `close_test.go`, `notify.go`

**Interfaces:**
- Consumes: Task 5.
- Produces: `(*Service) Run(ctx)` (tick por minuto, como `namevote`); `closeIfDue(ctx, now) error`; `reshuffle(ctx) error`.
- `closeIfDue`: se `now >= endsAt` e `ClosedAt` for nil, faz o `Sync` de cada `PendingSince(endsAt - 30min)` (quando houver provider). Depois `top := Rank(Totals(until=endsAt))[:10]`, `SetCoracao(CampaignKey, ids)`, `MarkClosed`, as DMs (top 10 e fora dele, com os textos da spec), a DM ao time tech (total, nº de doações, top 10 com valores) e o broadcast `apoio:update`. Só marca como fechada depois do `SetCoracao`. Se o `SetCoracao` falhar, loga e tenta no próximo tick.
- `reshuffle`: recalcula `Rank(Totals(until=endsAt))[:10]` e chama `SetCoracao`. DM só para `lost` e `gained`, com os textos da spec.

- [ ] Testes: `TestFechaUmaVezSo`; `TestFechaSemDoacoesNaoDaBadge`; `TestFechaReconferePendentesAntes` (Review Focus 3: pendente com `ApprovedAt` antes do fim entra); `TestPagoDepoisDeFecharNaoMudaRanking`; `TestAdiarDataNaoZera` (trocar `endsAt` mantém as somas); `TestEstornoDepoisDeFecharSobeO11` (DM só para quem perdeu e quem ganhou); `TestContaExcluidaDepoisDeFecharNaoRenumera` (com `Winners` vindo do banco: a vaga fica vazia e não há chamada a `SetCoracao`); `TestDMsDoFechamento` (textos exatos).
- [ ] FAIL → implementar → PASS. Commit `feat(apoio): fechamento da campanha e badge para o top 10`.

### Task 7: HTTP, webhook, ligação e deploy

**Files:**
- Create: `backend/internal/apoio/handler.go`, `handler_test.go`, `webhook.go`, `webhook_test.go`, `routes.go`, `backend/cmd/wire_apoio.go`
- Modify: `backend/cmd/wire.go` (chamar `wireApoio(badges)`), `backend/.env.example`, `.github/workflows/deploy.yml` (as 3 variáveis, como `VOTACAO_NOME_ATE`), `docs/HOSPEDAGEM.md` (seção nova com o passo a passo do painel do MP, a URL do webhook, o evento "Order (Mercado Pago)" e o SQL para conferir o ranking)

**Interfaces:**
- Rotas: `GET /api/apoio`, `POST /api/apoio/doacoes` (`{"amount_cents": int}`), `GET /api/apoio/doacoes/:id` (com login) e `POST /api/apoio/webhook/mercadopago` (sem login; `ratelimit.ByIP` com 120/min). No POST de doação, `ratelimit.ByIP` com 10/min.
- Erros → HTTP: `ErrDisabled` 404 `disabled`, `ErrClosed` 409 `closed`, `ErrInvalidAmount` 400 `invalid_amount`, `ErrNotEligible` 403 `not_eligible`, `ErrTooManyPending` 429 `too_many_pending`, `ErrNotFound` 404 `not_found` (doação de outra pessoa também dá 404).
- Webhook: lê `type`/`data.id` (query ou corpo) e ignora o que não for `order` (responde 200). Valida `mercadopago.VerifySignature` com os cabeçalhos `x-signature`/`x-request-id` (inválida → 401) e chama `Sync` com timeout de 10 s (erro → 500, para o MP tentar de novo).
- `wireApoio`: `endsAt := envTime("APOIO_ATE", …)`. Sem `MP_ACCESS_TOKEN`, o provider fica nil, e um adaptador pequeno no `cmd` converte os tipos do `mercadopago` para o `PixProvider`. Sem `MP_WEBHOOK_SECRET`, o webhook responde 503. O `View` funciona mesmo com tudo desligado: devolve `closed` com `Winners` quando a campanha já fechou e `ErrDisabled` quando nunca abriu.

- [ ] Testes: `TestWebhookAssinaturaInvalida401`, `TestWebhookIgnoraNaoOrder`, `TestWebhookChamaSync`, `TestWebhookSemSegredo503`, `TestDoacaoDeOutroDa404`, `TestErrosViramCodigos`, `TestViewFechadaSemToken` (Review Focus 5).
- [ ] FAIL → implementar → PASS; `go build ./... && go vet ./...`.
- [ ] Commit `feat(apoio): rotas, webhook do Mercado Pago e configuração do deploy`.

### Task 8: Cliente: API, regras e store

**Files:**
- Create: `frontend/src/renderer/src/features/apoio/api/apoio.ts`, `lib/apoio.ts`, `lib/apoio.test.ts`, `store/apoioStore.ts`, `store/apoioStore.test.ts`, `hooks/useApoioEvents.ts`

**Interfaces:**
- `api/apoio.ts`: tipos `ApoioView`, `ApoioRankEntry`, `ApoioCharge` (espelho do JSON da Task 4); `fetchApoio(): Promise<ApoioView | null>` (404 `disabled` → null); `createDonation(amountCents: number): Promise<ApoioCharge>`; `fetchDonation(id: string): Promise<ApoioCharge>`; `APOIO_UPDATE = 'apoio:update'`, `APOIO_PAID = 'apoio:paid'`.
- `lib/apoio.ts`: `AMOUNTS_CENTS = [500, 1000, 2500, 5000]`; `parseAmount(text: string): number | null` (aceita `12`, `12,50`, `R$ 12,50`, `12.5`; fora de 200..100000 → null); `formatBRL(cents: number): string` (`R$ 25,00`); `daysLeft(endsAt: string, now: Date): number`; `blockedLabel(b: string): string | null` (textos da spec).
- `store/apoioStore.ts` (Zustand, store próprio): `view`, `open`, `step: 'amount' | 'pix' | 'paid'`, `charge`, `paidPosition`, e as ações `load()`, `show()`, `hide()`, `donate(cents)`, `poll()` (a cada 5 s no passo pix; para no `paid`, no `expired` ou ao fechar) e `handleWsEvent(e)` (`apoio:update` troca só o `top`; `apoio:paid` com o id da cobrança aberta → `step = 'paid'`).

- [ ] Testes: `parseAmount` (válidos, `1,99` → null, `1000,01` → null, lixo → null); `formatBRL`; `daysLeft`; store `donate` → passo pix; `apoio:paid` de outra cobrança não muda o passo; `apoio:update` não apaga `my_total_cents`.
- [ ] `npx vitest run src/renderer/src/features/apoio` → FAIL → implementar → PASS. Commit `feat(apoio): store e API da campanha no app`.

### Task 9: Cliente: ícone na barra e modal

**Files:**
- Create: `features/apoio/components/ApoioGate.tsx`, `ApoioRailButton.tsx`, `ApoioModal.tsx`, `ApoioAmountStep.tsx`, `ApoioPixStep.tsx`, `ApoioRanking.tsx`, `ApoioModal.test.tsx`, `ApoioRailButton.test.tsx`
- Modify: `features/servers/components/ServerRail.tsx` (`<ApoioRailButton />` logo abaixo de "Melhorias"), o ponto onde o `NameVoteGate` é montado (montar o `ApoioGate` ao lado), `assets/main.css` (tokens `--support` e `--support-strong` em dourado, mapeados no tema do Tailwind)

**Interfaces:**
- Consumes: Task 8; `HeartIcon` de `shared/ui/icons/effects.tsx` (reexportar em `shared/ui/icons` se ainda não estiver).
- `ApoioRailButton`: só aparece com `view.open`; usa o padrão do `RailNavButton` com a cor `--support`; tooltip "Apoie a Salinha · fecha em {N} dias"; abre o modal.
- `ApoioAmountStep`: título, texto, os 4 valores e "Outro" (campo com `parseAmount`), botão "Apoiar com Pix" (Enter envia), nota sobre valores e `ApoioRanking`. Desativado com o motivo quando `!can_donate`.
- `ApoioPixStep`: valor, imagem do QR (`data:image/png;base64,` + `qr_base64`), "Copiar código" (clipboard), "aguardando pagamento…" e região `aria-live="polite"` que anuncia "Recebido, obrigado! Você está em {N}º.".
- `ApoioRanking`: posições 1..10 com avatar e nome e a linha "Você está em {N}º" / "Você ainda não apoiou nesta campanha". Nenhum valor de terceiros.
- Responsivo: tela cheia em < 640 px, grade de 3 colunas nos valores; ≥ 640 px, modal com no máximo ~520 px e 5 colunas; Esc fecha e o foco volta ao ícone.

- [ ] Testes (Testing Library): o ícone some sem campanha; valor + Enter chama `donate`; botão desativado mostra "Confirme seu e-mail para apoiar"; o passo pix mostra o QR e copia; `apoio:paid` mostra "Recebido…"; o ranking não renderiza valores.
- [ ] FAIL → implementar → PASS; `yarn typecheck`; `node scripts/check-design.mjs`.
- [ ] Conferir em 360/768/1280 px no `yarn dev:web` e rodar a skill `web-design-guidelines` nos componentes novos.
- [ ] Commit `feat(apoio): ícone na barra lateral e janela da campanha`.

### Task 10: Arte da badge e "Ver os 10"

**Files:**
- Create: `frontend/src/renderer/src/assets/badges/coracao-1.webp` (256 px), `coracao-1-64.webp` (64 px), fonte `docs/superpowers/specs/assets/coracao-badge.svg`
- Modify: `features/levels/api/badges.ts` (unidade `support_rank`), `features/levels/lib/badges.ts` (rótulo "N de 10", como `rank`), `lib/badgeArt.test.ts`, `lib/badgeUnits.test.ts`, `components/BadgesModal.tsx` (botão "Ver os 10" só na categoria `coracao`, que abre o modal do apoio em modo leitura com `Winners`)

**Interfaces:**
- Arte: blocos de ouro empilhados com o número, como o card "Pedra fundamental" do mockup (`.superpowers/brainstorm/*/content/apoio-v1.html`), em fundo transparente. Gerar os `.webp` renderizando o SVG no Chrome headless (canvas `toDataURL('image/webp')`) com um script descartável no scratchpad, fora do repo.
- `BadgesModal.tsx` tem 195 linhas: o botão entra como componente próprio (`CoracaoWinnersLink.tsx`), sem crescer o modal.

- [ ] Testes: `badgeArt('coracao', 1, 'sm')` existe; o rótulo de `support_rank` com valor 3 é "3 de 10"; o modal da categoria `coracao` mostra "Ver os 10" e outras categorias não.
- [ ] FAIL → implementar → PASS. Commit `feat(badges): arte da Coração da Salinha e lista dos 10`.

### Task 11: Verificação final

- [ ] `node scripts/affected-tests.mjs pr` verde (guardar a saída para o PR) e `node scripts/crap.mjs` sem função acima de 15.
- [ ] Sandbox do MP (credenciais de teste no `backend/.env` local, sem imprimir): `APOIO_ATE` para daqui a 10 min, `yarn dev:web` e backend local. Webhook por túnel (`cloudflared tunnel --url http://localhost:<porta>`) configurado no painel de teste. Pagar com o comprador de teste. Conferir: o modal vira "Recebido", o ranking atualiza em outra janela, a DM do bot chega, o fechamento dá a badge com aviso, o ícone some e o "Ver os 10" mostra a lista.
- [ ] Revisão de código num subagente contra a spec e o plano (`superpowers:requesting-code-review`).
- [ ] Pedir ok ao usuário para push e PR (base `develop`, `feat(apoio): ...`, modelo do repo, CRAP antes/depois, ADR 0078, screenshots responsivos).
