import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import type { CaseEvent } from '../../api/moderacao'
import { historyLine, seenText, when } from '../../lib/history'

function HistoryRow({ event }: { event: CaseEvent }) {
  const line = historyLine(event)
  const seen = seenText(event)
  return (
    <View style={styles.row}>
      <Text style={styles.text}>
        {line.text} <Text style={styles.muted}>{when(event.created_at)}</Text>
      </Text>
      {line.quote ? <Text style={styles.quote}>{line.quote}</Text> : null}
      {seen ? <Text style={styles.muted}>{seen}</Text> : null}
      {line.extra?.map((text) => (
        <Text key={text} style={styles.muted}>
          {text}
        </Text>
      ))}
    </View>
  )
}

/** O que o time e a pessoa já fizeram nesta denúncia. */
export function CaseHistory({ events }: { events: CaseEvent[] }) {
  if (events.length === 0) return null
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.title}>
        Histórico
      </Text>
      {events.map((e) => (
        <HistoryRow key={e.id} event={e} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  row: { gap: spacing.xs, borderLeftWidth: 2, borderLeftColor: colors.borderNormal, paddingLeft: spacing.md },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  quote: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgAccent, color: colors.textStrong, fontSize: fontSize.sm }
})
