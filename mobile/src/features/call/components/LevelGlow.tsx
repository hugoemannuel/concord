import { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet } from 'react-native'
import { onWsEvent } from '../../../shared/api/ws'
import { levelTier } from '../../levels/lib/levels'

/** Do nível 60 em diante, como no desktop. */
const GLOW_FROM = 60
const PULSE_MS = 800

/** A pessoa subiu de nível durante a chamada: o quadro dela brilha duas vezes na cor da faixa. */
export function LevelGlow({ userId }: { userId: string }) {
  const [level, setLevel] = useState<number | null>(null)
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(
    () =>
      onWsEvent(({ type, payload }) => {
        const up = payload as { user_id?: string; level?: number }
        // O mesmo aviso chega pela chamada, pelo servidor e por mim: igual ao que já brilha, não reinicia.
        if (type === 'level:up' && up.user_id === userId && (up.level ?? 0) >= GLOW_FROM) setLevel(up.level!)
      }),
    [userId]
  )

  useEffect(() => {
    if (level === null) return
    const to = (toValue: number) => Animated.timing(opacity, { toValue, duration: PULSE_MS, useNativeDriver: true })
    const glow = Animated.sequence([to(1), to(0), to(1), to(0)])
    glow.start(({ finished }) => finished && setLevel(null))
    return () => glow.stop()
  }, [level, opacity])

  if (level === null) return null
  const { color } = levelTier(level)
  return <Animated.View testID="level-glow" pointerEvents="none" style={[styles.glow, { opacity, borderColor: color, backgroundColor: `${color}33` }]} />
}

const styles = StyleSheet.create({ glow: { ...StyleSheet.absoluteFill, borderRadius: 16, borderWidth: 4 } })
