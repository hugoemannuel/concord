import { Ionicons } from '@expo/vector-icons'
import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { useReduceMotion } from '../../profile/hooks/pauseSignals'
import { typingAnimation } from '../lib/typingAnimations'

const STEP_MS = 300
const GAP_MS = 150

/** Um valor de 0 a 1 por parte, indo e voltando em sequência; parado (1) com "remover animações". */
function usePulse(parts: number): Animated.Value[] {
  const reduce = useReduceMotion()
  const values = useRef(Array.from({ length: parts }, () => new Animated.Value(1))).current
  useEffect(() => {
    if (reduce) {
      values.forEach((v) => v.setValue(1))
      return undefined
    }
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * GAP_MS),
          Animated.timing(v, { toValue: 0, duration: STEP_MS, useNativeDriver: true }),
          Animated.timing(v, { toValue: 1, duration: STEP_MS, useNativeDriver: true }),
          Animated.delay((values.length - 1 - i) * GAP_MS)
        ])
      )
    )
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [values, reduce])
  return values
}

/** Pontinhos: piscam, como sempre; na onda, sobem e descem. */
function Dots({ wave }: { wave: boolean }) {
  const values = usePulse(wave ? 4 : 3)
  return values.map((v, i) => (
    <Animated.View
      key={i}
      style={[
        styles.dot,
        wave
          ? { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-3, 2] }) }] }
          : { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }
      ]}
    />
  ))
}

function PulsingIcon({ icon }: { icon: keyof typeof Ionicons.glyphMap }) {
  const [value] = usePulse(1)
  const range = (from: number) => value.interpolate({ inputRange: [0, 1], outputRange: [from, 1] })
  return (
    <Animated.View style={{ opacity: range(0.6), transform: [{ scale: range(0.8) }] }}>
      <Ionicons name={icon} size={14} color={colors.textNormal} />
    </Animated.View>
  )
}

/** O desenho ao lado de "Fulano está digitando…" (versão simples do desktop), escondido do leitor de tela. */
export function TypingDrawing({ id }: { id: string | undefined }) {
  const known = typingAnimation(id)
  return (
    <View key={known.id} testID={`digitando-${known.id}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.row}>
      {known.icon ? <PulsingIcon icon={known.icon} /> : <Dots wave={known.id === 'onda'} />}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { minWidth: 21, height: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textNormal }
})
