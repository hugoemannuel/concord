import { SweepGradient, vec } from '@shopify/react-native-skia'
import { useEffect } from 'react'
import { cancelAnimation, Easing, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { useEffectMotion } from '../../hooks/useEffectMotion'
import type { RingColors } from '../../lib/cardBorder'

const TURN = Math.PI * 2
/** O Skia começa o giro à direita; o desktop, em cima. */
const TOP = -Math.PI / 2

interface CardRingProps {
  ring: RingColors
  /** Duração de uma volta, em ms; null = parado. */
  spinMs: number | null
  width: number
  height: number
}

/** As cores da borda em volta do centro do cartão, girando na thread de interface. */
export function CardRing({ ring, spinMs, width, height }: CardRingProps) {
  const angle = useSharedValue(TOP)
  const running = useEffectMotion() === 'run'
  useEffect(() => {
    if (!running || spinMs === null) return
    angle.value = TOP
    angle.value = withRepeat(withTiming(TOP + TURN, { duration: spinMs, easing: Easing.linear }), -1)
    return () => cancelAnimation(angle)
  }, [angle, running, spinMs])
  const transform = useDerivedValue(() => [{ rotate: angle.value }])
  const center = vec(width / 2, height / 2)
  return <SweepGradient c={center} origin={center} colors={ring.colors} positions={ring.positions} transform={transform} />
}
