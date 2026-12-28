import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'

export interface ArrowOption {
  id: string
  label: string
  /** Para onde a seta aponta, em graus (0 = para cima); ausente = o centro. */
  arrow?: number
}

/** Uma escolha de direção ou posição em botões de seta. */
export function ArrowGrid({ label, options, value, columns, onPick }: { label: string; options: readonly ArrowOption[]; value: string; columns: number; onPick: (id: string) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.grid, { maxWidth: columns * (MIN_TOUCH + spacing.xl) }]}>
      {options.map((o) => {
        const selected = value === o.id
        return (
          <View key={o.id} style={[styles.cell, { width: `${100 / columns}%` }]}>
            <Pressable accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: selected }} onPress={() => onPick(o.id)} style={[styles.button, selected && styles.on]}>
              <Ionicons name={o.arrow === undefined ? 'locate-outline' : 'arrow-up'} size={20} color={selected ? colors.textStrong : colors.interactiveNormal} style={{ transform: [{ rotate: `${o.arrow ?? 0}deg` }] }} />
            </Pressable>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs / 2 },
  cell: { padding: spacing.xs / 2 },
  button: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  on: { borderColor: colors.brand, backgroundColor: colors.bgAccent }
})
