import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'

interface ChoiceListProps<T extends string> {
  label: string
  options: { id: T; title: string; hint: string }[]
  onPick: (id: T) => void
}

/** Escolhas grandes, uma por toque: o gatilho, a ação ou o modelo. Duas colunas quando cabem. */
export function ChoiceList<T extends string>({ label, options, onPick }: ChoiceListProps<T>) {
  return (
    <View accessibilityLabel={label} style={styles.list}>
      {options.map((o) => (
        <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={o.title} accessibilityHint={o.hint} onPress={() => onPick(o.id)} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
          <Text style={styles.title}>{o.title}</Text>
          <Text style={styles.hint}>{o.hint}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  item: { flexGrow: 1, flexBasis: 260, minHeight: 56, justifyContent: 'center', gap: 2, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  pressed: { backgroundColor: veil(0.1) },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
