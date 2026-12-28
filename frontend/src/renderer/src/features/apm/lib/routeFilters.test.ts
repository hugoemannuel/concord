import { describe, expect, it } from 'vitest'
import type { EndpointRow } from '../api/apmTypes'
import { hasRouteFilter, methodsIn, pathOf, ROUTE_CHIPS, visibleRoutes } from './routeFilters'

const row = (route: string, change: Partial<EndpointRow> = {}): EndpointRow => ({
  route,
  requests: 10,
  requests_per_min: 1,
  errors: 0,
  errors_5xx: 0,
  error_pct: 0,
  typical_ms: 20,
  problem_ms: 100,
  max_ms: 200,
  avg_ms: 30,
  avg_queries: 1,
  db_share_pct: 50,
  n_plus_one_pct: 0,
  has_n_plus_one: false,
  agony: 1,
  total_ms: 300,
  time_share_pct: 10,
  prev_problem_ms: null,
  prev_requests: 0,
  ...change
})

const rows = [
  row('GET /api/amigos', { requests: 500, agony: 2, time_share_pct: 10, total_ms: 100 }),
  row('POST /api/mensagens', {
    errors: 3,
    errors_5xx: 3,
    error_pct: 30,
    agony: 2,
    time_share_pct: 60,
    total_ms: 900
  }),
  row('GET /api/canais', {
    errors: 2,
    has_n_plus_one: true,
    problem_ms: 900,
    prev_problem_ms: 200,
    typical_ms: 90
  })
]

const none = { search: '', only: '', method: '', sort: '' }
const paths = (filter: Partial<typeof none>): string[] =>
  visibleRoutes(rows, { ...none, ...filter }).map((r) => pathOf(r.route))

describe('tabela de rotas', () => {
  it('começa pela agonia, com o tempo total de desempate', () => {
    expect(paths({})).toEqual(['/mensagens', '/amigos', '/canais'])
  })

  it('ordena por qualquer coluna', () => {
    expect(paths({ sort: 'rota.asc' })).toEqual(['/amigos', '/canais', '/mensagens'])
    expect(paths({ sort: 'pedidos.desc' })[0]).toBe('/amigos')
    expect(paths({ sort: 'p50.desc' })[0]).toBe('/canais')
    expect(paths({ sort: 'p95.desc' })[0]).toBe('/canais')
    expect(paths({ sort: 'falhas.desc' })[0]).toBe('/mensagens')
    expect(paths({ sort: 'tempo.asc' })[0]).toBe('/amigos')
  })

  it('filtra por falha, recusa, consulta repetida e piora', () => {
    expect(ROUTE_CHIPS.map((c) => paths({ only: c.id }))).toEqual([
      ['/mensagens'],
      ['/canais'],
      ['/canais'],
      ['/canais']
    ])
    expect(paths({ only: 'nao-existe' })).toHaveLength(3)
  })

  it('filtra por método e busca', () => {
    expect(methodsIn(rows)).toEqual(['GET', 'POST'])
    expect(paths({ method: 'POST' })).toEqual(['/mensagens'])
    expect(paths({ search: 'CANA' })).toEqual(['/canais'])
    expect(hasRouteFilter(none)).toBe(false)
    expect(hasRouteFilter({ ...none, method: 'GET' })).toBe(true)
  })

  it('pedido sem rota não vira um método', () => {
    expect(methodsIn([...rows, row('(sem rota)')])).toEqual(['GET', 'POST'])
    expect(pathOf('(sem rota)')).toBe('(sem rota)')
  })
})
