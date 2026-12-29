import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { CheckRow } from '../../../bots/components/CheckRow'

interface ChecklistProps {
  legend: string
  empty: string
  options: { id: string; label: string }[]
  value: string[]
  onChange: (ids: string[]) => void
}

/** Marcar vários: nenhum marcado = todos. */
export function Checklist({ legend, empty, options, value, onChange }: ChecklistProps) {
  const lost = value.filter((id) => !options.some((o) => o.id === id))
  const items = [...options, ...lost.map((id) => ({ id, label: 'De outro servidor ou apagado' }))]
  const toggle = (id: string): void => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  return (
    <View style={styles.group}>
      <Text style={styles.legend}>{legend}</Text>
      <View style={styles.box}>
        {items.map((o) => (
          <CheckRow key={o.id} label={o.label} checked={value.includes(o.id)} onToggle={() => toggle(o.id)} />
        ))}
        {items.length === 0 ? <Text style={styles.none}>Nada para escolher neste servidor.</Text> : null}
      </View>
      {value.length === 0 ? <Text style={styles.hint}>{empty}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  legend: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  box: { paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  none: { paddingVertical: spacing.md, color: colors.textMuted, fontSize: fontSize.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
