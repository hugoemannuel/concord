# 0141. Observabilidade de queries e render no painel do time com pgx.QueryTracer e React.Profiler

- Status: aceito
- Data: 2026-12-27
- Complementa: [0067](0067-metricas-da-api-e-da-vps.md) (mesma VPS e retenção de 14 dias no Postgres), [0069](0069-metricas-do-aparelho.md) (lotes periódicos do cliente), [0097](0097-painel-do-time-em-admin.md) (painel do time em `/admin`)

## Contexto

O time quer uma nova aba **Desempenho** no Painel do time (`/admin/desempenho`) inspirada no layout do Skylight.io para inspecionar:
- tempo de resposta típico (p50) e problema (p95) por rota, popularidade e impacto (agonia);
- detalhamento de queries SQL por endpoint em sequência de eventos (waterfall), separando tempo de App, DB e Outros, e destacando padrões **N+1**;
- tempo de renderização e re-renderização das telas principais no React (desktop e web).

Forças em jogo:
- VPS pequena (2 vCPU, ~4 GB) compartilhada entre backend Go, Postgres, LiveKit, Caddy e Maestro;
- zero serviços externos e zero dependências novas no `go.mod` e no `package.json`;
- privacidade: nenhum valor literal de query, nenhum argumento SQL (`Args`), e nenhuma URL crua com IDs de usuário/canal;
- retenção limitada a 14 dias para manter o volume de disco controlado.

## Opções consideradas

1. **Coleta nativa em Go (`pgx.QueryTracer` + middleware Gin + Postgres) e `React.Profiler` em lotes no frontend** *(escolhida)*.
   - Prós: aproveita interfaces nativas do `pgx/v5` (`QueryTracer` e `BatchTracer`) e do React (`<Profiler>` + `react-dom/profiling`); zero dependências e zero serviços extras; segue exatamente o padrão da ADR 0067; permite modelar os dados diretamente para o layout Skylight (histogramas, N+1, waterfall condensado).
   - Contras: normalização SQL e agregação de traces ficam mantidas no próprio repositório (código pequeno e isolado).
2. **OpenTelemetry Go (`otelgin` + `otelpgx` + `sdk/trace`) com `SpanProcessor` próprio gravando no Postgres**.
   - Prós: padronizado para exportação OTLP futura.
   - Contras: exige dependências novas no `go.mod`, mais alocações por span, e ainda exigiria escrever o agregador, a detecção de N+1 e toda a interface do painel.
3. **APM externo / self-hosted (SigNoz, Grafana Tempo, Scout APM, Datadog)**.
   - Prós: UI pronta (Scout APM é o mais próximo do Skylight para N+1).
   - Contras: fora do painel da Salinha; self-hosted (ClickHouse/Tempo/Grafana) pesa demais para a VPS atual; SaaS traz custo recorrente.

## Decisão

Implementar coleta nativa no backend (`internal/platform/apptrace` + domínio `internal/apmobs`) e coleta agregada de render no frontend (`features/apm`), exibindo tudo em `/admin/desempenho` (protegido por `admin.RequireTeam`, devolvendo 404 para quem não é do time).

- **Backend**:
  - `PGXTracer` implementa `pgx.QueryTracer` e `pgx.BatchTracer`, anexado ao `pgxpool` via `database.ConnectWithRetryTracer`. Fora de pedidos HTTP (`FromContext(ctx) == nil`), o custo é apenas um lookup nulo no contexto.
  - Um middleware Gin cria o `Trace` no contexto do pedido, registra até 60 spans por pedido, normaliza SQL removendo comentários, strings e números soltos (preservando placeholders `$1`, `$2`), descarta `Args`, detecta N+1 (mesmo SQL normalizado ≥ 3 vezes no pedido) e acumula histogramas em memória por `(route, response_kind)`.
  - Um coletor grava agregados de endpoint a cada 1 min (`apm_endpoint_windows`, até 30 rotas por minuto) e até 30 traces representativos (`fast`, `typical`, `slow`) a cada 5 min (`apm_traces`).
  - Retenção de 14 dias executada de hora em hora nas 4 tabelas.
- **Frontend**:
  - O build desktop/web faz alias de `'react-dom/client'` para `'react-dom/profiling'` (exceto no Vitest) para habilitar `<Profiler>` em produção sem dependência nova.
  - `RenderProfiler` envolve as áreas principais (`AppShell`, `ServerSidebar`, `CallOverlay`, `AdminPanel`) e envia lotes agregados a cada 2 min (ou ao ocultar a janela) para `POST /api/obs/render`, respeitando allow-list fechada de telas, limite de corpo (16 KiB) e rate limit (6 pedidos / 5 min por `userID:sessionID`).
- **Interface**:
  - Aba **Desempenho** em `/admin/desempenho` com alternância `API e Queries` | `Render do app`, gráfico de área dupla (`p95`/`p50` + volume), barra de períodos (`5m`, `30m`, `6h`, `24h`, `3d`, `7d`, `14d`), tabela com popularidade/agonia/badges de DB e erro, e visão de detalhe com histograma clicável (`Todos`/`Mais rápidos`/`Mais lentos`), resumo `App`/`DB`/`Outros` e sequência de eventos (waterfall) com opção `Condensar trace` para agrupar N+1.

## Consequências

- Zero novas dependências no `go.mod` e `package.json`, e nenhum processo extra na VPS.
- Queries lentas e padrões N+1 ficam visíveis diretamente no Painel do time, sem expor parâmetros sensíveis.
- Volume estimado no pior caso (14 dias): ~600 mil linhas agregadas + ~120 mil traces/amostras compactas, com limpeza automática a cada hora.
- O alias `react-dom/profiling` adiciona um pequeno overhead de profiling nos renders das áreas envolvidas; o custo é limitado ao envio agregado em lote.

## Fontes

- pgx v5 `QueryTracer` e `BatchTracer`: https://pkg.go.dev/github.com/jackc/pgx/v5#QueryTracer
- React `<Profiler>` API: https://react.dev/reference/react/Profiler
- ADR 0067 (métricas da API e VPS): `docs/adr/0067-metricas-da-api-e-da-vps.md`
- ADR 0097 (painel do time em `/admin`): `docs/adr/0097-painel-do-time-em-admin.md`
