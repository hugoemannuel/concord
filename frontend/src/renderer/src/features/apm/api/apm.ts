import { request } from '../../../shared/api/client'

export type ApmRange = '5m' | '30m' | '6h' | '24h' | '3d' | '7d' | '14d'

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

export interface TimelinePoint {
  at: string
  p50_ms: number
  p95_ms: number
  rate: number
  count: number
  errors: number
  minutes: number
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
  response_kind: string
  requests: number
  errors: number
  typical_ms: number
  problem_ms: number
  max_ms: number
  avg_ms: number
  avg_queries: number
  db_share_pct: number
  n_plus_one_pct: number
  has_n_plus_one: boolean
  popularity: number
  agony: number
  total_ms: number
}

export interface EndpointsOverview {
  range: ApmRange
  label: string
  from: string
  to: string
  bucket_minutes: number
  problem_ms: number
  typical_ms: number
  requests_per_min: number
  total_requests: number
  timeline: TimelinePoint[]
  endpoints: EndpointRow[]
}

export interface EndpointDetail {
  range: ApmRange
  route: string
  response_kind: string
  requests: number
  errors: number
  avg_ms: number
  p50_ms: number
  p95_ms: number
  max_ms: number
  breakdown: BreakdownPct
  distribution: HistogramBar[]
  traces: ApmTrace[]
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
  popularity: number
  agony: number
  total_ms: number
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

export interface RenderOverview {
  range: ApmRange
  label: string
  from: string
  to: string
  bucket_minutes: number
  problem_ms: number
  typical_ms: number
  renders_per_min: number
  total_renders: number
  timeline: TimelinePoint[]
  screens: RenderScreenRow[]
}

export interface RenderDetail {
  range: ApmRange
  screen: string
  renders: number
  slow_renders: number
  avg_ms: number
  avg_base_ms: number
  memo_saved_pct: number
  p50_ms: number
  p95_ms: number
  max_ms: number
  distribution: HistogramBar[]
  samples: RenderSample[]
}

const BASE = '/admin/desempenho'

export function fetchEndpointsOverview(range: ApmRange): Promise<EndpointsOverview> {
  return request(`${BASE}/endpoints?range=${encodeURIComponent(range)}`)
}

export function fetchEndpointDetail(
  route: string,
  kind: string,
  range: ApmRange
): Promise<EndpointDetail> {
  const q = new URLSearchParams({ route, kind, range })
  return request(`${BASE}/endpoints/detalhe?${q.toString()}`)
}

export function fetchRenderOverview(range: ApmRange): Promise<RenderOverview> {
  return request(`${BASE}/render?range=${encodeURIComponent(range)}`)
}

export function fetchRenderDetail(screen: string, range: ApmRange): Promise<RenderDetail> {
  const q = new URLSearchParams({ screen, range })
  return request(`${BASE}/render/detalhe?${q.toString()}`)
}
