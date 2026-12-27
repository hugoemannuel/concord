import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { EndpointsOverview } from '../api/apm'
import ApmTab, { DetailBody, OverviewBody } from './ApmTab'
import { DistributionChart } from './DistributionChart'
import { OverviewTimeline } from './OverviewTimeline'
import { EndpointsTable } from './EndpointsTable'
import { EventSequence } from './EventSequence'

describe('Apm components', () => {
  it('renderiza ApmTab, DistributionChart, OverviewTimeline, EndpointsTable e EventSequence', () => {
    const overview: EndpointsOverview = {
      range: '6h',
      label: 'Últimas 6 horas',
      from: '2026-12-27T06:00:00Z',
      to: '2026-12-27T12:00:00Z',
      bucket_minutes: 5,
      problem_ms: 420,
      typical_ms: 85,
      requests_per_min: 120,
      total_requests: 720,
      timeline: [
        { at: '2026-12-27T10:00:00Z', p50_ms: 80, p95_ms: 300, rate: 100, count: 500, errors: 1, minutes: 5 },
        { at: '2026-12-27T11:00:00Z', p50_ms: 90, p95_ms: 420, rate: 140, count: 700, errors: 0, minutes: 5 }
      ],
      endpoints: [
        {
          route: 'GET /api/channels/:id/messages',
          response_kind: 'json',
          requests: 300,
          errors: 1,
          typical_ms: 85,
          problem_ms: 420,
          max_ms: 600,
          avg_ms: 110,
          avg_queries: 5,
          db_share_pct: 68,
          n_plus_one_pct: 20,
          has_n_plus_one: true,
          popularity: 5,
          agony: 4,
          total_ms: 33000
        }
      ]
    }

    const html = renderToStaticMarkup(
      <>
        <ApmTab />
        <DetailBody state={{ status: 'loading' }} onBack={vi.fn()} />
        <DetailBody state={{ status: 'error' }} onBack={vi.fn()} />
        <DetailBody
          state={{
            status: 'ok',
            mode: 'api',
            data: {
              range: '6h',
              route: 'GET /api/x',
              response_kind: 'json',
              requests: 10,
              errors: 0,
              avg_ms: 50,
              p50_ms: 40,
              p95_ms: 90,
              max_ms: 120,
              breakdown: { app: 60, db: 40, other: 0 },
              distribution: [{ label: '50ms', min_ms: 0, max_ms: 50, count: 10 }],
              traces: []
            }
          }}
          onBack={vi.fn()}
        />
        <DetailBody
          state={{
            status: 'ok',
            mode: 'render',
            data: {
              range: '6h',
              screen: 'AppShell',
              renders: 20,
              slow_renders: 2,
              avg_ms: 10,
              avg_base_ms: 20,
              memo_saved_pct: 50,
              p50_ms: 8,
              p95_ms: 18,
              max_ms: 24,
              distribution: [{ label: '16ms', min_ms: 0, max_ms: 16, count: 20 }],
              samples: []
            }
          }}
          onBack={vi.fn()}
        />
        <OverviewBody
          state={{ status: 'error' }}
          range="6h"
          onRange={vi.fn()}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
        />
        <OverviewBody
          state={{ status: 'ok', mode: 'api', data: overview }}
          range="6h"
          onRange={vi.fn()}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
        />
        <OverviewBody
          state={{
            status: 'ok',
            mode: 'render',
            data: {
              range: '6h',
              label: 'Últimas 6 horas',
              from: '2026-12-27T06:00:00Z',
              to: '2026-12-27T12:00:00Z',
              bucket_minutes: 5,
              problem_ms: 20,
              typical_ms: 6,
              renders_per_min: 10,
              total_renders: 60,
              timeline: overview.timeline,
              screens: []
            }
          }}
          range="6h"
          onRange={vi.fn()}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
        />
        <DistributionChart
          title="Distribuição"
          bars={[
            { label: '10ms', min_ms: 0, max_ms: 10, count: 5 },
            { label: '50ms', min_ms: 10, max_ms: 50, count: 0 }
          ]}
          selection={{ start: 0, end: 0 }}
          onChange={vi.fn()}
        />
        <OverviewTimeline
          range={overview.range}
          problemMs={overview.problem_ms}
          typicalMs={overview.typical_ms}
          ratePerMin={overview.requests_per_min}
          rateLabel="Requisições"
          points={overview.timeline}
        />
        <EndpointsTable rows={overview.endpoints} onSelect={vi.fn()} />
        <EventSequence
          condense
          trace={{
            id: 1,
            captured_at: '2026-12-27T11:00:00Z',
            route: 'GET /api/channels/:id/messages',
            response_kind: 'json',
            status: 200,
            bucket: 'slow',
            total_ms: 120,
            db_ms: 40,
            app_ms: 80,
            other_ms: 0,
            query_count: 2,
            has_n_plus_one: false,
            spans: [
              { kind: 'db', name: 'SELECT FROM messages', sql: 'SELECT * FROM messages WHERE id = $1', offset_ms: 10, duration_ms: 20 },
              { kind: 'db', name: 'SELECT FROM messages', sql: 'SELECT * FROM messages WHERE id = $1', offset_ms: 40, duration_ms: 20 }
            ]
          }}
        />
      </>
    )

    expect(html).toContain('API e queries')
    expect(html).toContain('Não foi possível carregar o detalhe.')
    expect(html).toContain('GET /api/x')
    expect(html).toContain('AppShell')
    expect(html).toContain('Distribuição')
    expect(html).toContain('Resposta problema (p95)')
    expect(html).toContain('GET /api/channels/:id/messages')
    expect(html).toContain('N+1')
    expect(html).toContain('2 itens · SELECT FROM messages')
  })
})
