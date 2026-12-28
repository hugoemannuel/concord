import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../../shared/theme/tokens'
import { EFFECT_ICONS } from '../../../../profile/lib/effectIcons'
import { presetSwatch } from '../../../../profile/lib/presetSwatch'
import { PROFILE_PRESETS } from '../../../../profile/lib/profilePresets'
import { sameTheme, type ProfileTheme } from '../../../../profile/lib/profileTheme'

const PRESETS = PROFILE_PRESETS.map((preset) => ({ ...preset, swatch: presetSwatch(preset.theme), icon: preset.theme.effect === 'none' ? null : EFFECT_ICONS[preset.theme.effect] }))

/** Predefinições em miniaturas (o efeito aparece como ícone no canto; a prévia grande mostra de verdade). */
export function ThemePresets({ value, onPick }: { value: ProfileTheme; onPick: (theme: ProfileTheme) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Predefinições" style={styles.grid}>
      {PRESETS.map((preset) => {
        const selected = sameTheme(preset.theme, value)
        return (
          <Pressable key={preset.id} accessibilityRole="radio" accessibilityLabel={preset.label} accessibilityState={{ selected }} onPress={() => onPick(preset.theme)} style={[styles.item, selected && styles.itemOn]}>
            <View style={[styles.outer, preset.swatch.outer]}>
              <View style={[styles.inner, preset.swatch.inner]}>{preset.icon ? <Ionicons name={preset.icon} size={12} color={colors.white} style={styles.icon} /> : null}</View>
            </View>
            <Text numberOfLines={1} style={styles.label}>
              {preset.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  item: { width: 76, padding: spacing.xs, gap: spacing.xs, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  itemOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  outer: { height: 40, borderRadius: radius.md, overflow: 'hidden' },
  inner: { flex: 1, borderRadius: radius.sm, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 3 },
  icon: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 2 },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' }
})
