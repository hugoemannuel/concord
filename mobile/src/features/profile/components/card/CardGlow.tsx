import { useEffect, useState } from 'react'
import { Animated, Easing, StyleSheet } from 'react-native'
import { radius } from '../../../../shared/theme/tokens'
import { useEffectMotion } from '../../hooks/useEffectMotion'
import type { BorderGlow } from '../../lib/cardBorder'
import { NonInteractive } from './NonInteractive'

const PEAK = 0.9

/** De `rest` a 0,9 e de volta, na thread de interface; parado, fica em `rest`. */
function usePulse({ rest, pulseMs }: BorderGlow): Animated.Value {
  const [opacity] = useState(() => new Animated.Value(rest))
  const running = useEffectMotion() === 'run'
  useEffect(() => {
    opacity.setValue(rest)
    if (!running || pulseMs === null) return
    const half = { duration: pulseMs / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }
    const loop = Animated.loop(Animated.sequence([Animated.timing(opacity, { toValue: PEAK, ...half }), Animated.timing(opacity, { toValue: rest, ...half })]))
    loop.start()
    return () => loop.stop()
  }, [opacity, rest, pulseMs, running])
  return opacity
}

/** O brilho do neon e do "Pulsar" em volta do cartão (fica atrás e para fora dele). */
export function CardGlow({ glow }: { glow: BorderGlow }) {
  const opacity = usePulse(glow)
  return (
    <NonInteractive testID="card-glow">
      {glow.steady ? <Animated.View style={[styles.glow, { boxShadow: `0px 0px 6px ${glow.color}` }]} /> : null}
      <Animated.View testID="card-glow-pulse" style={[styles.glow, { boxShadow: `0px 0px 12px 1px ${glow.color}, 0px 0px 26px 3px ${glow.color}`, opacity }]} />
    </NonInteractive>
  )
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.lg }
})
