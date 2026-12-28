// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/apmFixtures.ts): mantenha os dois iguais.
// Dados de mentira para os testes dos componentes da aba.
import type {
  ApmSummary,
  ApmTotals,
  ApmWindow,
  EndpointDetail,
  EndpointRow,
  QueryDetail,
  QueryRow,
  RenderDetail,
  RenderOverview,
  RenderTotals,
  TimelinePoint
} from '../api/apmTypes'

export const win: ApmWindow = {
  range: '6h',
  label: 'Últimas 6 horas',
  from: '2026-12-27T10:00:00Z',
  to: '2026-12-27T10:20:00Z',
  bucket_minutes: 5,
  zoomed: false
}

const point = (minute: number, change: Partial<TimelinePoint> = {}): TimelinePoint => ({
  at: `2026-12-27T10:${String(minute).padStart(2, '0')}:00Z`,
  p50_ms: 20,
  p95_ms: 180,
  rate: 30,
  count: 150,
  errors: 4,
  errors_5xx: 1,
  db_share_pct: 60,
  minutes: 5,
  ...change
})

/** Com movimento, sem medição, medido e parado, com movimento. */
export const timeline = [
  point(0),
  point(5, { p50_ms: null, p95_ms: null, rate: 0, count: 0, errors: 0, errors_5xx: 0, minutes: 0 }),
  point(10, { p50_ms: null, p95_ms: null, rate: 0, count: 0, errors: 0, errors_5xx: 0 }),
  point(15)
]

export const totals: ApmTotals = {
  minutes: 15,
  requests: 300,
  requests_per_min: 20,
  errors_5xx: 2,
  errors_4xx: 6,
  error_pct: 0.67,
  refused_pct: 2,
  avg_ms: 40,
  p50_ms: 20,
  p95_ms: 180,
  p99_ms: 900,
  max_ms: 1200,
  db_ms_per_request: 12,
  db_share_pct: 60,
  queries_per_request: 4.2,
  n_plus_one_pct: 35
}

export const summary: ApmSummary = {
  ...win,
  period: { from: win.from, to: win.to, bucket_minutes: 5, points: timeline },
  timeline,
  current: totals,
  previous: { ...totals, p95_ms: 90 },
  collection: {
    first_at: '2026-12-26T10:00:00Z',
    last_at: '2026-12-27T10:19:00Z',
    detailed_since: '2026-12-26T10:00:00Z',
    minutes: 15,
    expected_minutes: 20,
    every_minutes: 1,
    details_every_minutes: 5,
    retention_days: 14
  }
}

export const route: EndpointRow = {
  route: 'GET /api/channels/:id/messages',
  requests: 300,
  requests_per_min: 20,
  errors: 8,
  errors_5xx: 2,
  error_pct: 0.67,
  typical_ms: 20,
  problem_ms: 180,
  max_ms: 1200,
  avg_ms: 40,
  avg_queries: 4.2,
  db_share_pct: 60,
  n_plus_one_pct: 35,
  has_n_plus_one: true,
  agony: 3,
  total_ms: 12_000,
  time_share_pct: 42,
  prev_problem_ms: 90,
  prev_requests: 280
}

export const query: QueryRow = {
  id: '00000000000000ab',
  name: 'SELECT FROM messages',
  sql: 'SELECT id FROM messages WHERE channel_id = $1',
  requests: 100,
  calls: 1400,
  errors: 0,
  repeated_requests: 35,
  max_per_request: 14,
  total_ms: 7000,
  avg_ms: 5,
  max_ms: 220,
  db_share_pct: 58,
  route_count: 1,
  routes: [route.route]
}

const distribution = [
  { label: '10ms', min_ms: 0, max_ms: 10, count: 200 },
  { label: '250ms', min_ms: 10, max_ms: 250, count: 98 },
  { label: '250ms+', min_ms: 250, max_ms: 0, count: 2 }
]

export const routeDetail: EndpointDetail = {
  ...win,
  route: route.route,
  requests: 300,
  errors: 8,
  breakdown: { app: 30, db: 60, other: 10 },
  distribution,
  current: totals,
  previous: null,
  timeline,
  statuses: [
    { status: 404, count: 5 },
    { status: 500, count: 2 }
  ],
  queries: [query],
  traces: [
    {
      id: 7,
      captured_at: '2026-12-27T10:15:00Z',
      route: route.route,
      response_kind: 'json',
      status: 200,
      bucket: 'slow',
      total_ms: 1200,
      db_ms: 700,
      app_ms: 400,
      other_ms: 100,
      query_count: 90,
      has_n_plus_one: true,
      spans: [0, 100, 200].map((offset) => ({
        kind: 'db' as const,
        name: query.name,
        sql: query.sql,
        offset_ms: offset,
        duration_ms: 50,
        error: offset === 200
      }))
    }
  ]
}

export const queryDetail: QueryDetail = {
  ...win,
  ...query,
  used_by: [
    {
      route: route.route,
      requests: 100,
      calls: 1400,
      repeated_requests: 35,
      max_per_request: 14,
      total_ms: 7000,
      avg_ms: 5,
      max_ms: 220
    }
  ],
  timeline: [
    { at: '2026-12-27T10:00:00Z', calls: 700, total_ms: 3500, avg_ms: 5 },
    { at: '2026-12-27T10:05:00Z', calls: 0, total_ms: 0, avg_ms: null }
  ]
}

const renderTotals: RenderTotals = {
  renders: 500,
  slow_renders: 100,
  slow_pct: 20,
  p50_ms: 4,
  p95_ms: 40,
  max_ms: 90,
  avg_ms: 8
}
const versions = [
  { target: 'desktop', app_version: '0.8.10', renders: 400, slow_pct: 24, p95_ms: 44, max_ms: 90 },
  { target: 'web', app_version: 'outra', renders: 100, slow_pct: 4, p95_ms: 12, max_ms: 30 }
]

export const screens: RenderOverview = {
  ...win,
  current: renderTotals,
  previous: { ...renderTotals, slow_pct: 5 },
  timeline,
  screens: [
    {
      screen: 'AppShell',
      phase: 'update',
      renders: 500,
      slow_renders: 100,
      slow_pct: 20,
      typical_ms: 4,
      problem_ms: 40,
      avg_ms: 8,
      avg_base_ms: 16,
      memo_saved_pct: 50,
      max_ms: 90,
      total_ms: 4000,
      prev_problem_ms: 15
    }
  ],
  versions
}

export const screenDetail: RenderDetail = {
  ...win,
  screen: 'AppShell',
  memo_saved_pct: 50,
  current: renderTotals,
  previous: null,
  timeline,
  distribution,
  versions,
  samples: [
    {
      id: 1,
      captured_at: '2026-12-27T10:16:00Z',
      screen: 'AppShell',
      phase: 'mount',
      actual_ms: 90,
      base_ms: 120,
      route_pattern: '/servers/:id',
      target: 'desktop',
      app_version: '0.8.10'
    }
  ]
}
