import { useMemo, type ReactNode } from 'react'
import { useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useStableCallback } from '../hooks/useStableCallback'
import { awayEnd, awayOffset, type AwayEdge } from '../lib/swipeAway'

const TIMING = { duration: 160 }
/** Menos que isto é toque no aviso. */
const DRAG_MIN = 8

interface SwipeAwayProps {
  /** A borda da tela em que o aviso fica: por ela ele também sai. */
  edge: AwayEdge
  onAway: () => void
  testID?: string
  children: ReactNode
}

/**
 * Um aviso que some ao ser arrastado para fora (para os lados ou para a borda dele). Só tira da tela: quem usa continua
 * com o toque ou com o tempo para fechar. Precisa de uma raiz de gestos em volta (`GestureHandlerRootView`).
 */
export function SwipeAway({ edge, onAway, testID, children }: SwipeAwayProps) {
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const { width } = useWindowDimensions()
  const away = useStableCallback(onAway)
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(DRAG_MIN)
      .maxPointers(1)
      .onUpdate((e) => {
        'worklet'
        const at = awayOffset({ x: e.translationX, y: e.translationY }, edge)
        x.value = at.x
        y.value = at.y
      })
      .onEnd((e, success) => {
        'worklet'
        const end = success ? awayEnd({ x: e.translationX, y: e.translationY, velocityX: e.velocityX, velocityY: e.velocityY }, edge) : 'stay'
        if (end === 'left' || end === 'right') x.value = withTiming(end === 'left' ? -width : width, TIMING)
        if (end !== 'stay') return scheduleOnRN(away)
        x.value = withTiming(0, TIMING)
        y.value = withTiming(0, TIMING)
      })
    return testID ? pan.withTestId(testID) : pan
  }, [edge, width, testID, away, x, y])
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }))
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View collapsable={false} style={moved}>
        {children}
      </Animated.View>
    </GestureDetector>
  )
}
