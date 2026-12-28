import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { SelectField } from '../../../shared/ui/SelectField'
import type { ApmRange, ApmSummary } from '../api/apmTypes'
import type { ApmData } from '../lib/apmData'
import { APM_RANGES } from '../lib/apmFormat'
import { rangeIn } from '../lib/apmUrl'
import { collectionNote, oldDataNote } from '../lib/collection'

const RANGES = APM_RANGES.map((r) => ({ value: r.key, label: r.title }))

function Notes({ summary }: { summary: ApmSummary }) {
  const { text, warn } = collectionNote(summary)
  const old = oldDataNote(summary)
  return (
    <>
      <Text style={[styles.note, warn && styles.warn]}>{text}</Text>
      {old ? <Text style={styles.note}>{old}</Text> : null}
    </>
  )
}

/** O topo de toda visão: que período ela mostra e como anda a medição. */
export function PeriodHeader({ range, summary, onRange }: { range: ApmRange; summary: ApmData<ApmSummary>; onRange: (range: ApmRange) => void }) {
  return (
    <View style={styles.box}>
      <SelectField label="Período" value={range} options={RANGES} onChange={(raw) => onRange(rangeIn(raw))} />
      {summary.data ? <Notes summary={summary.data} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs },
  note: { color: colors.textMuted, fontSize: fontSize.xs },
  warn: { color: colors.textWarning }
})
