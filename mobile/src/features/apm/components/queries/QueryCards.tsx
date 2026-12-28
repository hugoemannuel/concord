import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Tag } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import { apmItemRoute } from '../../../team/lib/teamArea'
import type { ApmRange, QueryRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import { DEFAULT_QUERY_SORT, QUERY_SORT_KEYS, visibleQueries, type QuerySortKey } from '../../lib/queryTable'
import { parseSort } from '../../lib/tableSort'
import { SortPicker, type SortColumn } from '../shared/SortPicker'

const columns = (share: string): SortColumn<QuerySortKey>[] => [
  { value: 'consulta', label: 'Consulta', text: true },
  { value: 'tempo', label: share },
  { value: 'vezes', label: 'Vezes' },
  { value: 'media', label: 'Média' },
  { value: 'pior', label: 'Pior caso' },
  { value: 'rotas', label: 'Rotas que usam' }
]

/** O nome da coluna da fatia: do servidor inteiro ou de uma rota. */
export const SERVER_SHARE = 'Parte do banco'
const ROUTE_SHARE = 'Parte do banco nesta rota'

/** Uma consulta ao banco com os números dela; tocar abre o detalhe. */
export function QueryCard({ row: q, share = SERVER_SHARE, range }: { row: QueryRow; share?: string; range: ApmRange }) {
  return (
    <FactCard
      title={q.name}
      tags={q.repeated_requests > 0 ? <Tag label={`Repete até ${formatCount(q.max_per_request)} vezes num pedido`} tone="warning" /> : null}
      facts={[
        { label: share, value: `${formatPct(q.db_share_pct)} (${formatDuration(q.total_ms)})` },
        { label: 'Vezes', value: formatCount(q.calls) },
        { label: 'Média', value: formatDuration(q.avg_ms) },
        { label: 'Pior caso', value: formatDuration(q.max_ms) },
        { label: 'Rotas que usam', value: formatCount(q.route_count) }
      ]}
      onPress={() => router.push(apmItemRoute('consultas', q.id, range))}
    >
      <Text numberOfLines={3} style={styles.sql}>
        {q.sql}
      </Text>
    </FactCard>
  )
}

export function QuerySort({ sort, share = SERVER_SHARE, onSort }: { sort: string; share?: string; onSort: (sort: string) => void }) {
  return <SortPicker columns={columns(share)} sort={parseSort(sort, QUERY_SORT_KEYS, DEFAULT_QUERY_SORT)} onSort={onSort} />
}

/** As consultas de uma rota (poucas), dentro do detalhe dela. */
export function RouteQueries({ rows, range }: { rows: QueryRow[]; range: ApmRange }) {
  const [sort, setSort] = useState('')
  return (
    <>
      {rows.length > 1 ? <QuerySort sort={sort} share={ROUTE_SHARE} onSort={setSort} /> : null}
      {visibleQueries(rows, '', sort).map((q) => (
        <QueryCard key={q.id} row={q} share={ROUTE_SHARE} range={range} />
      ))}
    </>
  )
}

const styles = StyleSheet.create({ sql: { color: colors.textMuted, fontSize: fontSize.xs, fontFamily: 'monospace' } })
