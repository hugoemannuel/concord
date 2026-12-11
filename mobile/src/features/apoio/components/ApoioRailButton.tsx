import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet } from 'react-native'
import { colors, MIN_TOUCH } from '../../../shared/theme/tokens'
import { daysLeft } from '../lib/apoio'
import { useApoioStore } from '../store/apoioStore'

const SIZE = 48

export function railLabel(days: number): string {
  return days <= 1 ? 'Apoie a Salinha · fecha hoje' : `Apoie a Salinha · fecha em ${days} dias`
}

/** Coração dourado no trilho enquanto a campanha de apoio está aberta. */
export function ApoioRailButton() {
  const view = useApoioStore((s) => s.view)
  if (!view?.open || !view.ends_at) return null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={railLabel(daysLeft(view.ends_at, new Date()))}
      onPress={() => useApoioStore.getState().show()}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <Ionicons name="heart" size={24} color={colors.yellow} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  item: { width: SIZE, height: SIZE, minHeight: MIN_TOUCH, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(240,178,50,0.5)', backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: 'rgba(240,178,50,0.2)' }
})
