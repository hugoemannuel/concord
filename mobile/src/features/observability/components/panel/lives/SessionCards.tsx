import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize } from '../../../../../shared/theme/tokens'
import { Card, Tags } from '../../../../team/components/kit/Blocks'
import { FactCard } from '../../../../team/components/kit/FactCard'
import type { EventRow, LiveRow, WorstRow } from '../../../api/observability'
import { mediaLine } from '../../../lib/panel/mediaFormat'
import { durationLabel, eventLabel, kindLabel, numberLabel, pctLabel, platformLabel, qualityLine } from '../../../lib/panel/reportFormat'
import { timeLabel } from '../../../lib/panel/timeLabel'

function limitedBy(row: LiveRow): string {
  const parts = [row.cpu_ratio >= 0.1 ? `CPU ${pctLabel(row.cpu_ratio)}` : '', row.bandwidth_ratio >= 0.1 ? `banda ${pctLabel(row.bandwidth_ratio)}` : '']
  return parts.filter(Boolean).join(', ') || '—'
}

/** Uma live recente (quem transmitiu), com o que os espectadores viram. */
export function LiveCard({ row: r }: { row: LiveRow }) {
  return (
    <FactCard
      title={r.username || '—'}
      detail={`${timeLabel(r.started_at)} · ${durationLabel(r.duration_seconds)}`}
      facts={[
        { label: 'Codec', value: r.codec || '—' },
        { label: 'Na placa', value: pctLabel(r.hardware_ratio) },
        { label: 'Abaixo do alvo', value: pctLabel(r.below_ratio) },
        { label: 'Limitada por', value: limitedBy(r) },
        { label: 'Espectadores', value: String(r.viewers) },
        { label: 'Congel./min', value: numberLabel(r.viewer_freezes_per_min) },
        { label: 'Decod. no processador', value: pctLabel(r.viewer_software_ratio) },
        { label: 'Sistema', value: r.os || '—' }
      ]}
    />
  )
}

/** As linhas de números de uma sessão ruim; só o que foi medido. */
function worstLines(row: WorstRow): string[] {
  const live = `Abaixo do alvo ${pctLabel(row.below_ratio)} · ${numberLabel(row.freezes_per_min)} congel./min · perda ${numberLabel(row.loss_pct)}% · ${row.gpu || 'placa desconhecida'}`
  return [row.kind === 'call' ? null : live, qualityLine(row), mediaLine(row)].filter((line): line is string => line !== null)
}

/** Uma das piores sessões (de live ou de voz) e o motivo provável. */
export function WorstCard({ row }: { row: WorstRow }) {
  return (
    <Card>
      <Text style={styles.name}>
        {row.username || '—'} · {kindLabel(row.kind)}
      </Text>
      <Text style={styles.muted}>{[durationLabel(row.duration_seconds), row.codec || '—', row.os || '—', platformLabel(row)].join(' · ')}</Text>
      {worstLines(row).map((line) => (
        <Text key={line} style={styles.line}>
          {line}
        </Text>
      ))}
      <Tags items={row.reasons} tone="warning" />
    </Card>
  )
}

const eventTime = (iso: string): string => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** O que aconteceu, com quem e quando. */
export function EventItem({ event: e }: { event: EventRow }) {
  return (
    <View accessible style={styles.event}>
      <Text style={styles.line}>
        <Text style={styles.name}>{eventLabel(e.type, e.detail)}</Text> · {e.username || '—'} · {kindLabel(e.kind)}
      </Text>
      <Text style={styles.muted}>{[eventTime(e.at), e.detail].filter(Boolean).join(' · ')}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  line: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  event: { gap: 2, borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 8 }
})
