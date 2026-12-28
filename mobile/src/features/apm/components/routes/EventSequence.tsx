import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { CodeBlock } from '../../../team/components/kit/CodeBlock'
import type { ApmTrace } from '../../api/apmTypes'
import { formatDuration } from '../../lib/apmFormat'
import { SPAN_COLOR } from '../../lib/spanColor'
import { buildRootAppSegments, buildWaterfallRows, type SpanSegment, type WaterfallRow } from '../../lib/waterfall'

/** Quando aconteceu e quanto durou, na largura do pedido inteiro. O número ao lado é o que o leitor lê. */
function Track({ segments, total, color }: { segments: SpanSegment[]; total: number; color: string }) {
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.track}>
      {segments.map((s) => (
        <View
          key={s.offsetMs}
          style={[styles.segment, { left: `${Math.min(99, (s.offsetMs / total) * 100)}%`, width: `${Math.max(0.8, (s.durationMs / total) * 100)}%`, backgroundColor: color }]}
        />
      ))}
    </View>
  )
}

function rowNote(row: WaterfallRow): string {
  return [row.count > 1 ? `${row.count} vezes` : '', row.hasError ? 'falhou' : ''].filter(Boolean).join(', ')
}

/** Uma consulta (ou serviço de fora) do pedido; tocar mostra o texto dela. */
function EventRow({ row, total }: { row: WaterfallRow; total: number }) {
  const [open, setOpen] = useState(false)
  const note = rowNote(row)
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={[row.label, note, formatDuration(row.selfMs)].filter(Boolean).join(', ')} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.press}>
        <View style={styles.line}>
          <Text numberOfLines={1} style={styles.name}>
            {row.label}
          </Text>
          <Text style={styles.time}>{formatDuration(row.selfMs)}</Text>
        </View>
        {note ? <Text style={[styles.note, row.isRepeated && styles.repeated, row.hasError && styles.failed]}>{note}</Text> : null}
        <Track segments={row.segments} total={total} color={SPAN_COLOR[row.kind]} />
      </Pressable>
      {open ? <CodeBlock label={row.label} text={row.sql ?? row.label} /> : null}
    </View>
  )
}

/** O que aconteceu dentro de um pedido, na ordem: o código e cada consulta. */
export function EventSequence({ trace }: { trace: ApmTrace }) {
  const [grouped, setGrouped] = useState(true)
  const total = Math.max(trace.total_ms, 0.1)
  const rows = useMemo(() => buildWaterfallRows(trace.spans, grouped), [trace.spans, grouped])
  const appSegments = useMemo(() => buildRootAppSegments(total, trace.spans), [total, trace.spans])
  return (
    <View style={styles.box}>
      <SwitchRow title="Juntar consultas iguais" value={grouped} onChange={setGrouped} />
      <View style={styles.press}>
        <View style={styles.line}>
          <Text style={styles.name}>Código da rota</Text>
          <Text style={styles.time}>{formatDuration(trace.app_ms)}</Text>
        </View>
        <Track segments={appSegments} total={total} color={SPAN_COLOR.app} />
      </View>
      {rows.length === 0 ? <Text style={styles.note}>Este pedido não foi ao banco.</Text> : null}
      {rows.map((row) => (
        <EventRow key={row.id} row={row} total={total} />
      ))}
      {trace.query_count > trace.spans.length ? (
        <Text style={styles.note}>
          O pedido fez {trace.query_count} consultas; as primeiras {trace.spans.length} estão aqui.
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  row: { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  press: { minHeight: MIN_TOUCH, justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm, fontFamily: 'monospace' },
  time: { color: colors.textStrong, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  note: { color: colors.textMuted, fontSize: fontSize.xs },
  repeated: { color: colors.textWarning },
  failed: { color: colors.textDanger },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.bgAccent },
  segment: { position: 'absolute', top: 0, bottom: 0, borderRadius: 2 }
})
