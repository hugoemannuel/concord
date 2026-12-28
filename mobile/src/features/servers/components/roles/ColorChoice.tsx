import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, spacing } from '../../../../shared/theme/tokens'
import { ColorPicker } from '../../../../shared/ui/colorPicker/ColorPicker'
import { parseColorCss, roleColorCss } from '../../lib/permissions'

// As cores prontas do desktop (RoleColorField.tsx).
const SWATCHES = [0x1abc9c, 0x2ecc71, 0x3498db, 0x9b59b6, 0xe91e63, 0xf1c40f, 0xe67e22, 0xe74c3c, 0x95a5a6, 0x607d8b]
const FALLBACK_COLOR = '#99aab5'

function Swatch({ color, selected, onPress }: { color: number | null; selected: boolean; onPress: () => void }) {
  const css = roleColorCss(color)
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={css ? `Cor ${css}` : 'Sem cor'}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.swatch, { backgroundColor: css ?? 'transparent' }, !css && styles.outlined, selected && styles.selected]}
    >
      {css ? null : <Ionicons name="ban-outline" size={18} color={colors.textMuted} />}
    </Pressable>
  )
}

interface ColorChoiceProps {
  label: string
  value: number | null
  /** Acrescenta o "Sem cor". */
  none?: boolean
  onPick: (color: number | null) => void
}

/** Uma cor de cargo: as prontas, ou qualquer outra no seletor livre. */
export function ColorChoice({ label, value, none = false, onPick }: ColorChoiceProps) {
  const [free, setFree] = useState(false)
  const css = roleColorCss(value)
  const other = value !== null && !SWATCHES.includes(value)
  return (
    <View style={styles.choice}>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.swatches}>
        {none ? <Swatch color={null} selected={value === null} onPress={() => onPick(null)} /> : null}
        {SWATCHES.map((c) => (
          <Swatch key={c} color={c} selected={value === c} onPress={() => onPick(c)} />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Escolher outra cor"
          accessibilityState={{ expanded: free }}
          onPress={() => setFree((open) => !open)}
          style={[styles.swatch, styles.outlined, other && [styles.selected, { backgroundColor: css }]]}
        >
          <Ionicons name={free ? 'chevron-up' : 'color-palette-outline'} size={20} color={colors.textStrong} />
        </Pressable>
      </View>
      {free ? <ColorPicker label={label} value={css ?? FALLBACK_COLOR} onChange={(hex) => onPick(parseColorCss(hex))} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  choice: { gap: spacing.md },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  outlined: { borderColor: colors.borderNormal },
  selected: { borderColor: colors.textStrong }
})
