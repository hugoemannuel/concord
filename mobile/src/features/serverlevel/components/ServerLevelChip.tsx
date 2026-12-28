import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius } from '../../../shared/theme/tokens'
import { badgeBackground } from '../../levels/lib/levelBadgeStyle'
import { useServerLevel } from '../hooks/useServerLevel'
import { serverLevelBadge } from '../lib/serverLevelBadge'
import { replayServerLevelUp } from '../lib/serverLevelUpStart'

/** O selo "Nv. N" já com o nível conhecido, no material da faixa (bronze, prata, ouro…). Tocar roda a animação. */
export function ServerLevelPill({ level, label, onPress }: { level: number; label: string; onPress: () => void }) {
  const look = serverLevelBadge(level)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text: `Nível ${level} · ${look.name}` }}
      onPress={onPress}
      hitSlop={14}
      style={({ pressed }) => [styles.pill, { backgroundColor: look.colors[0], backgroundImage: badgeBackground(look) }, pressed && styles.pressed]}
    >
      <Text style={[styles.text, { color: look.text }]}>Nv. {level}</Text>
    </Pressable>
  )
}

/** O selo de nível no cabeçalho do servidor; o que dá XP está no menu do servidor (Nível do servidor). */
export function ServerLevelChip({ serverId }: { serverId: string }) {
  const progress = useServerLevel(serverId)
  if (!progress) return null
  return <ServerLevelPill level={progress.level} label="Ver animação do nível do servidor" onPress={() => replayServerLevelUp(serverId)} />
}

const styles = StyleSheet.create({
  pill: { flexShrink: 0, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderSubtle, overflow: 'hidden' },
  text: { fontSize: fontSize.xs, fontWeight: '700' },
  pressed: { transform: [{ scale: 0.95 }] }
})
