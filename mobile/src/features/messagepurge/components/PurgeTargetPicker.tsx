import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { PurgeTarget } from '../api/messagePurge'
import { targetLabel } from '../lib/purgeForm'

/** Lista de servidores ou conversas para "Um servidor" / "Uma DM". */
export function PurgeTargetPicker({
  targets,
  selected,
  onSelect
}: {
  targets: PurgeTarget[]
  selected: string | undefined
  onSelect: (id: string) => void
}) {
  return (
    <View style={styles.list}>
      {targets.map((t) => {
        const label = targetLabel(t)
        return (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            accessibilityLabel={t.name}
            accessibilityState={{ selected: selected === t.id }}
            onPress={() => onSelect(t.id)}
            style={[styles.item, selected === t.id && styles.itemOn]}
          >
            <Text numberOfLines={1} style={styles.text}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { marginTop: spacing.sm, gap: 2, padding: 4, borderRadius: radius.md, backgroundColor: colors.bgInput },
  item: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md },
  itemOn: { backgroundColor: 'rgba(151, 151, 159, 0.2)' },
  text: { color: colors.textNormal, fontSize: fontSize.sm }
})
