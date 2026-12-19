import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

/** Opção de escolha única em pílula (dia, servidor, call), com alvo de 44 dp. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress} style={[styles.chip, selected && styles.on]}>
      <Text numberOfLines={1} style={[styles.text, selected && styles.textOn]}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  on: { borderColor: colors.textStrong, backgroundColor: colors.bgAccent },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  textOn: { color: colors.textStrong }
})
