// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/queryTable.ts): mantenha os dois iguais.
// Colunas e busca da tabela de consultas. Puro.
import type { QueryRow } from '../api/apmTypes'
import { matches, parseSort, sortRows, type TableSort } from './tableSort'

export type QuerySortKey = 'consulta' | 'tempo' | 'vezes' | 'media' | 'pior' | 'rotas'

export const QUERY_SORT_KEYS: readonly QuerySortKey[] = [
  'consulta',
  'tempo',
  'vezes',
  'media',
  'pior',
  'rotas'
]
export const DEFAULT_QUERY_SORT: TableSort<QuerySortKey> = { key: 'tempo', dir: 'desc' }

const VALUE: Record<QuerySortKey, (row: QueryRow) => number | string> = {
  consulta: (q) => q.name,
  tempo: (q) => q.total_ms,
  vezes: (q) => q.calls,
  media: (q) => q.avg_ms,
  pior: (q) => q.max_ms,
  rotas: (q) => q.route_count
}

export function visibleQueries(rows: QueryRow[], search: string, sort: string): QueryRow[] {
  const { key, dir } = parseSort(sort, QUERY_SORT_KEYS, DEFAULT_QUERY_SORT)
  return sortRows(
    rows.filter((q) => matches(search, q.name, q.sql, ...q.routes)),
    VALUE[key],
    dir
  )
}
