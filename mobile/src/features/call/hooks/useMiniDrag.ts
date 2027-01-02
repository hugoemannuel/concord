import { useEffect, useMemo } from 'react'
import { useWindowDimensions } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { tick } from '../../../shared/lib/tick'
import { miniLeaving, miniRest } from '../lib/miniWindow'

const TIMING = { duration: 180 }
/** Menos que isso é toque, não arraste. */
const DRAG_MIN = 6

/**
 * Arrastar a miniatura da transmissão de `userId`: ela segue o dedo e, solta, fica inteira na tela. Saindo por um dos lados,
 * esmaece, o celular vibra e soltar chama `onAway`. Outra transmissão nasce no canto.
 */
export function useMiniDrag(userId: string | null, onAway: (userId: string) => void) {
  const { width, height } = useWindowDimensions()
  const { top, bottom } = useSafeAreaInsets()
  const area = useMemo(() => ({ width, height, top, bottom }), [width, height, top, bottom])
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const from = useSharedValue({ x: 0, y: 0 })
  const leaving = useSharedValue(false)
  const away = useStableCallback(() => {
    if (userId !== null) onAway(userId)
  })
  useEffect(() => {
    x.value = 0
    y.value = 0
  }, [userId, x, y])
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .withTestId('miniatura-arrastar')
        .minDistance(DRAG_MIN)
        .maxPointers(1)
        .onStart(() => {
          'worklet'
          from.value = { x: x.value, y: y.value }
        })
        .onUpdate((e) => {
          'worklet'
          x.value = from.value.x + e.translationX
          y.value = from.value.y + e.translationY
          const now = miniLeaving({ x: x.value, y: y.value }, 0, area) !== null
          if (now && !leaving.value) scheduleOnRN(tick)
          leaving.value = now
        })
        .onEnd((e, success) => {
          'worklet'
          const at = { x: x.value, y: y.value }
          const side = success ? miniLeaving(at, e.velocityX, area) : null
          if (side) {
            x.value = withTiming(at.x + (side === 'right' ? area.width : -area.width), TIMING)
            return scheduleOnRN(away)
          }
          const rest = miniRest(at, area)
          x.value = withTiming(rest.x, TIMING)
          y.value = withTiming(rest.y, TIMING)
        })
        .onFinalize(() => {
          'worklet'
          leaving.value = false
        }),
    [area, away, x, y, from, leaving]
  )
  const moved = useAnimatedStyle(() => ({ opacity: leaving.value ? 0.5 : 1, transform: [{ translateX: x.value }, { translateY: y.value }] }))
  return { gesture, moved }
}
