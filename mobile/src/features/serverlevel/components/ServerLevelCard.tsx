import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useServerLevel } from '../hooks/useServerLevel'
import { ServerLevelBar } from './ServerLevelBar'

/** O nível no topo do menu do servidor; tocar abre de onde vem o XP. */
export function ServerLevelCard({ serverId, onOpen }: { serverId: string; onOpen: () => void }) {
  const progress = useServerLevel(serverId)
  if (!progress) return null
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Nível ${progress.level} do servidor. Ver de onde vem o XP`} onPress={onOpen} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <ServerLevelBar progress={progress} />
      <Text style={styles.link}>Ver de onde vem o XP</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { minHeight: MIN_TOUCH, gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  link: { color: colors.textMuted, fontSize: fontSize.xs },
  pressed: { opacity: 0.75 }
})
