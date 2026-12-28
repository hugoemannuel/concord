import { useEffect, useState } from 'react'
import { Animated, StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { ARRIVAL_BADGE_MS, isArrivalActive } from '../lib/recentArrivals'
import { useCallSessionStore } from '../store/callSessionStore'
import { useRecentArrivalsStore } from '../store/recentArrivalsStore'

export const useRecentArrival = (channelId: string | null, userId: string): boolean =>
  useRecentArrivalsStore((s) => channelId !== null && isArrivalActive(s.arrivals, channelId, userId, Date.now()))

const FADE_MS = 600

/** Pílula verde "Chegou": a pessoa acabou de entrar nesse canal de voz. Some sozinha em 5 s. */
export function ArrivalBadge({ channelId, userId }: { channelId: string | null; userId: string }) {
  const arrived = useRecentArrival(channelId, userId)
  const [opacity] = useState(() => new Animated.Value(1))
  useEffect(() => {
    if (!arrived) return
    opacity.setValue(1)
    const fade = Animated.timing(opacity, { toValue: 0, delay: ARRIVAL_BADGE_MS - FADE_MS, duration: FADE_MS, useNativeDriver: true })
    fade.start()
    return () => fade.stop()
  }, [arrived, opacity])
  if (!arrived) return null
  return (
    <Animated.View style={[styles.badge, { opacity }]}>
      <Text style={styles.text}>Chegou</Text>
    </Animated.View>
  )
}

/** O mesmo selo no quadro da pessoa na tela da chamada (o canal é o da minha). */
export function CallArrivalBadge({ userId }: { userId: string }) {
  const channelId = useCallSessionStore((s) => s.channelId)
  return <ArrivalBadge channelId={channelId} userId={userId} />
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.greenStrong },
  text: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700' }
})
