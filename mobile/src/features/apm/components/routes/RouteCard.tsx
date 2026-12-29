import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Tag, type Tone } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import type { EndpointRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct, formatRate } from '../../lib/apmFormat'
import { methodOf, pathOf } from '../../lib/routeFilters'
import { slowerNote } from '../../lib/tiles'

/** O que salta aos olhos numa rota, embaixo do nome dela. */
function badges(row: EndpointRow): { label: string; tone: Tone }[] {
  const refused = row.errors - row.errors_5xx
  const list: { label: string; tone: Tone }[] = []
  if (row.errors_5xx > 0) list.push({ label: `${formatCount(row.errors_5xx)} com falha`, tone: 'danger' })
  if (row.has_n_plus_one) list.push({ label: `N+1 em ${row.n_plus_one_pct}% dos pedidos`, tone: 'warning' })
  if (refused > 0) list.push({ label: `${formatCount(refused)} recusados`, tone: 'neutral' })
  return list
}

/** Um tempo e, se mudou de verdade, a comparação com antes. */
export function timeFact(label: string, now: number, before: number | null) {
  const note = slowerNote(now, before)
  return { label, value: note ? `${formatDuration(now)} (${note.text})` : formatDuration(now), tone: note?.tone }
}

/** Uma rota com os números dela; tocar abre o detalhe. */
export function RouteCard({ row, onPress }: { row: EndpointRow; onPress: () => void }) {
  const tags = badges(row)
  return (
    <FactCard
      title={`${methodOf(row.route)} ${pathOf(row.route)}`.trim()}
      tags={
        tags.length > 0 ? (
          <View style={styles.tags}>
            {tags.map((t) => (
              <Tag key={t.label} {...t} />
            ))}
          </View>
        ) : null
      }
      facts={[
        { label: 'Agonia', value: `${row.agony} de 4`, tone: row.agony >= 3 ? 'warning' : undefined },
        { label: 'Pedidos', value: `${formatCount(row.requests)} (${formatRate(row.requests_per_min)})` },
        { label: 'Metade em até', value: formatDuration(row.typical_ms) },
        timeFact('95% em até', row.problem_ms, row.prev_problem_ms),
        { label: 'Com falha', value: formatPct(row.error_pct) },
        { label: 'Tempo total', value: `${formatPct(row.time_share_pct)} (${formatDuration(row.total_ms)})` }
      ]}
      onPress={onPress}
    />
  )
}

const styles = StyleSheet.create({ tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs } })
