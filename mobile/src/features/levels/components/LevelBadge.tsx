import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { badgeBackground, levelBadgeStyle } from '../lib/levelBadgeStyle'
import { levelTier } from '../lib/levels'
import { useLevelStore } from '../store/levelStore'

const RADIUS = 6

/** Selo "Nv 12" já com o nível conhecido. O degradê vai no estilo do View (sem canvas: barato em listas longas). */
export function LevelPill({ level, size = 'sm' }: { level: number; size?: 'sm' | 'md' }) {
  const look = levelBadgeStyle(level)
  const tier = levelTier(level)
  const font = size === 'md' ? 11 : 9
  return (
    <View
      accessible
      accessibilityLabel={`Nível ${level} · ${tier.name}`}
      style={[styles.pill, { backgroundColor: look.colors[0], backgroundImage: badgeBackground(look), paddingHorizontal: size === 'md' ? 6 : 4, paddingVertical: size === 'md' ? 2 : 1 }]}
    >
      <Text style={[styles.text, { color: look.text, fontSize: font }, look.halo ? { textShadowColor: look.halo, textShadowRadius: 2, textShadowOffset: { width: 0, height: 0 } } : null]}>
        <Text style={{ opacity: look.dimLabel ? 0.7 : 0.9 }}>Nv </Text>
        {level}
      </Text>
    </View>
  )
}

/**
 * Selo de nível de uma pessoa: busca o nível (em lote) e não mostra nada enquanto não tem. Com `onPress`
 * vira botão (tocar a animação do nível, como clicar no selo no desktop).
 */
export function LevelBadge({ userId, size, onPress }: { userId: string; size?: 'sm' | 'md'; onPress?: () => void }) {
  const level = useLevelStore((s) => s.levels[userId])
  const ensureLevels = useLevelStore((s) => s.ensureLevels)
  useEffect(() => {
    ensureLevels([userId])
  }, [userId, ensureLevels])
  if (level === undefined) return null
  if (!onPress) return <LevelPill level={level} size={size} />
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Tocar a animação do nível ${level}`} onPress={onPress} hitSlop={12} style={({ pressed }) => pressed && styles.pressed}>
      <LevelPill level={level} size={size} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', borderRadius: RADIUS, overflow: 'hidden' },
  text: { fontWeight: '800', letterSpacing: 0.5 },
  pressed: { transform: [{ scale: 0.95 }] }
})
