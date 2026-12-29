// Cópia do desktop (frontend/src/renderer/src/features/apm/api/apmTypes.ts): mantenha os dois iguais.
// O que o servidor devolve em /admin/desempenho (backend/internal/apmobs).

export type ApmRange = '5m' | '30m' | '6h' | '24h' | '3d' | '7d' | '14d'

/** Que período e que trecho a resposta mostra. */
export interface ApmWindow {
  range: ApmRange
  label: string
  from: string
  to: string
  bucket_minutes: number
  zoomed: boolean
}

export interface ApmSpan {
  kind: 'db' | 'app' | 'other'
  name: string
  sql?: string
  offset_ms: number
  duration_ms: number
  error?: boolean
}

export interface ApmTrace {
  id: number
  captured_at: string
  route: string
  response_kind: string
  status: number
  bucket: string
  total_ms: number
  db_ms: number
  app_ms: number
  other_ms: number
  query_count: number
  has_n_plus_one: boolean
  spans: ApmSpan[]
}

/**
 * Um ponto dos gráficos. `minutes` = minutos com medição: zero é "não mediu",
 * diferente de `count` zero ("mediu e não chegou nada").
 */
export interface TimelinePoint {
  at: string
  p50_ms: number | null
  p95_ms: number | null
  rate: number
  count: number
  errors: number
  errors_5xx: number
  db_share_pct: number
  minutes: number
}

export interface ApmSeries {
  from: string
  to: string
  bucket_minutes: number
  points: TimelinePoint[]
}

export interface ApmTotals {
  minutes: number
  requests: number
  requests_per_min: number
  errors_5xx: number
  errors_4xx: number
  error_pct: number
  refused_pct: number
  avg_ms: number
  p50_ms: number
  p95_ms: number
  p99_ms: number
  max_ms: number
  db_ms_per_request: number
  db_share_pct: number
  queries_per_request: number
  n_plus_one_pct: number
}

export interface ApmCollection {
  first_at: string | null
  last_at: string | null
  /** Antes disto, falha do servidor entrava como recusa (medição antiga). */
  detailed_since: string | null
  minutes: number
  expected_minutes: number
  every_minutes: number
  details_every_minutes: number
  retention_days: number
}

export interface ApmSummary extends ApmWindow {
  /** O período inteiro, mesmo com zoom num trecho. */
  period: ApmSeries
  timeline: TimelinePoint[]
  current: ApmTotals
  previous: ApmTotals | null
  collection: ApmCollection
}

export type AttentionKind = 'falhas' | 'piorou' | 'repeticao' | 'consulta' | 'consumo' | 'tela'

export interface AttentionItem {
  kind: AttentionKind
  severity: 'alta' | 'media'
  route?: string
  query_id?: string
  query_name?: string
  screen?: string
  count: number
  total: number
  pct: number
  ms: number
  previous_ms?: number
  max_per_request?: number
}

export interface HistogramBar {
  label: string
  min_ms: number
  max_ms: number
  count: number
}

export interface BreakdownPct {
  app: number
  db: number
  other: number
}

export interface EndpointRow {
  route: string
  requests: number
  requests_per_min: number
  errors: number
  errors_5xx: number
  error_pct: number
  typical_ms: number
  problem_ms: number
  max_ms: number
  avg_ms: number
  avg_queries: number
  db_share_pct: number
  n_plus_one_pct: number
  has_n_plus_one: boolean
  agony: number
  total_ms: number
  time_share_pct: number
  prev_problem_ms: number | null
  prev_requests: number
}

export interface EndpointsOverview extends ApmWindow {
  endpoints: EndpointRow[]
}

export interface StatusCount {
  status: number
  count: number
}

export interface QueryRow {
  id: string
  name: string
  sql: string
  requests: number
  calls: number
  errors: number
  repeated_requests: number
  max_per_request: number
  total_ms: number
  avg_ms: number
  max_ms: number
  db_share_pct: number
  route_count: number
  routes: string[]
}

export interface EndpointDetail extends ApmWindow {
  route: string
  requests: number
  errors: number
  breakdown: BreakdownPct
  distribution: HistogramBar[]
  current: ApmTotals
  previous: ApmTotals | null
  timeline: TimelinePoint[]
  statuses: StatusCount[]
  queries: QueryRow[]
  traces: ApmTrace[]
}

export interface QueriesOverview extends ApmWindow {
  db_total_ms: number
  queries: QueryRow[]
}

export interface QueryRouteRow {
  route: string
  requests: number
  calls: number
  repeated_requests: number
  max_per_request: number
  total_ms: number
  avg_ms: number
  max_ms: number
}

export interface QueryPoint {
  at: string
  calls: number
  total_ms: number
  avg_ms: number | null
}

export interface QueryDetail extends ApmWindow, QueryRow {
  used_by: QueryRouteRow[]
  timeline: QueryPoint[]
}

export interface RenderScreenRow {
  screen: string
  phase: string
  renders: number
  slow_renders: number
  slow_pct: number
  typical_ms: number
  problem_ms: number
  avg_ms: number
  avg_base_ms: number
  memo_saved_pct: number
  max_ms: number
  total_ms: number
  prev_problem_ms: number | null
}

export interface RenderSample {
  id: number
  captured_at: string
  screen: string
  phase: string
  actual_ms: number
  base_ms: number
  route_pattern: string
  target: string
  app_version: string
}

export interface RenderTotals {
  renders: number
  slow_renders: number
  slow_pct: number
  p50_ms: number
  p95_ms: number
  max_ms: number
  avg_ms: number
}

export interface RenderVersionRow {
  target: string
  app_version: string
  renders: number
  slow_pct: number
  p95_ms: number
  max_ms: number
}

export interface RenderOverview extends ApmWindow {
  current: RenderTotals
  previous: RenderTotals | null
  timeline: TimelinePoint[]
  screens: RenderScreenRow[]
  versions: RenderVersionRow[]
}

export interface RenderDetail extends ApmWindow {
  screen: string
  memo_saved_pct: number
  current: RenderTotals
  previous: RenderTotals | null
  timeline: TimelinePoint[]
  distribution: HistogramBar[]
  versions: RenderVersionRow[]
  samples: RenderSample[]
}
