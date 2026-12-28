import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../../shared/theme/tokens'
import { Card } from '../../../../team/components/kit/Blocks'
import type { EngineRow } from '../../../api/engineReport'
import { engineLabel } from '../../../lib/panel/engineFormat'

const ENGINES = ['nativo', 'chromium'] as const

export interface CompareLine {
  label: string
  value: (row: EngineRow) => string
}

/** Uma linha por medida e uma coluna por motor (três colunas cabem em 360 px). */
export function EngineCompare({ lines, rows }: { lines: readonly CompareLine[]; rows: EngineRow[] }) {
  const engines = ENGINES.map((engine) => ({ name: engineLabel(engine), row: rows.find((r) => r.engine === engine) }))
  const cell = (value: CompareLine['value'], row: EngineRow | undefined): string => (row ? value(row) : '—')
  return (
    <Card>
      <View style={styles.line} importantForAccessibility="no-hide-descendants">
        <Text style={styles.label} />
        {engines.map((e) => (
          <Text key={e.name} style={styles.head}>
            {e.name}
          </Text>
        ))}
      </View>
      {lines.map(({ label, value }) => (
        <View key={label} accessible accessibilityLabel={`${label}. ${engines.map((e) => `${e.name}: ${cell(value, e.row)}`).join('. ')}`} style={styles.line}>
          <Text style={styles.label}>{label}</Text>
          {engines.map((e) => (
            <Text key={e.name} style={styles.value}>
              {cell(value, e.row)}
            </Text>
          ))}
        </View>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xs },
  label: { flex: 2, color: colors.textSecondary, fontSize: fontSize.sm },
  head: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  value: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] }
})
