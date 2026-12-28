import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import type { StatRow } from '../lib/liveStats'

/** Linhas "nome: valor" (estatísticas da transmissão e da conexão), lidas juntas pelo leitor de tela. */
export function StatList({ rows }: { rows: StatRow[] }) {
  return (
    <View style={styles.list}>
      {rows.map(({ label, value }) => (
        <View key={label} accessible accessibilityLabel={`${label}: ${value}`} style={styles.row}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value}>{value}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  label: { color: colors.textMuted, fontSize: fontSize.sm },
  value: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'right' }
})
