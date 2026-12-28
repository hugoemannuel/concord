import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

interface TabRowProps<T extends string> {
  label: string
  tabs: readonly { id: T; label: string }[]
  active: T
  onSelect: (id: T) => void
}

/** Abas que quebram de linha com a letra grande, em vez de cortar. */
export function TabRow<T extends string>({ label, tabs, active, onSelect }: TabRowProps<T>) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={styles.row}>
      {tabs.map((tab) => {
        const selected = tab.id === active
        return (
          <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected }} onPress={() => onSelect(tab.id)} style={[styles.tab, selected && styles.selected]}>
            <Text style={[styles.text, selected && styles.selectedText]}>{tab.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tab: { flexGrow: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.md },
  selected: { backgroundColor: colors.bgAccent },
  text: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  selectedText: { color: colors.textStrong }
})
