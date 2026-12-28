// Porte do desktop (frontend/src/renderer/src/features/apm/lib/routeFilters.ts).
// Filtros e colunas da tabela de rotas. Puro.
import type { EndpointRow } from '../api/apmTypes'
import { trendOf } from './compare'
import { matches, parseSort, sortRows, type TableSort } from './tableSort'

export type RouteSortKey = 'rota' | 'pedidos' | 'p50' | 'p95' | 'falhas' | 'tempo' | 'agonia'

export const ROUTE_SORT_KEYS: readonly RouteSortKey[] = [
  'rota',
  'pedidos',
  'p50',
  'p95',
  'falhas',
  'tempo',
  'agonia'
]
export const DEFAULT_ROUTE_SORT: TableSort<RouteSortKey> = { key: 'agonia', dir: 'desc' }

const VALUE: Record<RouteSortKey, (row: EndpointRow) => number | string> = {
  rota: (r) => pathOf(r.route),
  pedidos: (r) => r.requests,
  p50: (r) => r.typical_ms,
  p95: (r) => r.problem_ms,
  falhas: (r) => r.error_pct,
  tempo: (r) => r.total_ms,
  // Dentro do mesmo nível, quem gasta mais tempo primeiro.
  agonia: (r) => r.agony + Math.min(0.99, r.time_share_pct / 101)
}

export const ROUTE_CHIPS: { id: string; label: string; test: (row: EndpointRow) => boolean }[] = [
  { id: 'falhas', label: 'Com falha', test: (r) => r.errors_5xx > 0 },
  { id: 'recusas', label: 'Com recusa', test: (r) => r.errors > r.errors_5xx },
  { id: 'repetidas', label: 'Repete consulta (N+1)', test: (r) => r.has_n_plus_one },
  {
    id: 'piorou',
    label: 'Ficou mais lenta',
    test: (r) => trendOf(r.problem_ms, r.prev_problem_ms, 'tempo') === 'pior'
  }
]

/** O método, ou vazio no grupo dos pedidos sem rota ("(sem rota)"). */
export const methodOf = (route: string): string => /^[A-Z]+(?= )/.exec(route)?.[0] ?? ''

/** O caminho sem o método e sem o /api, que toda rota tem. */
export const pathOf = (route: string): string =>
  route.slice(methodOf(route).length).trimStart().replace(/^\/api(?=\/)/, '')

/** Os métodos que aparecem na lista, em ordem alfabética. */
export const methodsIn = (rows: EndpointRow[]): string[] =>
  [...new Set(rows.map((r) => methodOf(r.route)))].filter(Boolean).sort()

/** O que a pessoa escolheu em cima da lista; vazio = tudo, na ordem padrão. */
export interface RouteFilter {
  search: string
  /** Um dos ROUTE_CHIPS. */
  only: string
  method: string
  /** "coluna.asc" ou "coluna.desc". */
  sort: string
}

export const NO_ROUTE_FILTER: RouteFilter = { search: '', only: '', method: '', sort: '' }

export function visibleRoutes(rows: EndpointRow[], filter: RouteFilter): EndpointRow[] {
  const chip = ROUTE_CHIPS.find((c) => c.id === filter.only)
  const kept = rows.filter(
    (r) =>
      (!chip || chip.test(r)) &&
      (!filter.method || methodOf(r.route) === filter.method) &&
      matches(filter.search, r.route)
  )
  const { key, dir } = parseSort(filter.sort, ROUTE_SORT_KEYS, DEFAULT_ROUTE_SORT)
  return sortRows(kept, VALUE[key], dir)
}

export const hasRouteFilter = ({ search, only, method }: RouteFilter): boolean =>
  Boolean(search.trim() || only || method)
