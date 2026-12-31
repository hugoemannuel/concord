import { useMemo } from 'react'
import { Vibration } from 'react-native'
import { Gesture, type PanGesture } from 'react-native-gesture-handler'
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { pullOf, pullTriggers, type SwipeDirection } from '../lib/swipeAction'
import { useStableCallback } from './useStableCallback'

const BACK = { duration: 180 }
/** O toque curto que avisa: soltar agora vale. */
const TICK_MS = 12
/** Só depois disto no sentido certo: a rolagem de dentro (SideScroll) e a barra do áudio pegam o dedo antes. */
const ACTIVE = 18
/** Foi para o lado contrário: desiste. */
const FAIL_BACK = 10
/** Saiu do eixo: desiste. */
const FAIL_ACROSS = 12

const tick = (): void => Vibration.vibrate(TICK_MS)

interface PullOptions {
  direction: SwipeDirection
  /** Quanto o conteúdo saiu do lugar: quem chama desenha. */
  offset: SharedValue<number>
  onTrigger: () => void
  enabled?: boolean
  testID?: string
}

/** O gesto de arrastar e soltar para agir: o conteúdo segue o dedo, o celular vibra quando já vale e ele volta ao lugar. */
export function usePull({ direction, offset, onTrigger, enabled = true, testID }: PullOptions): PanGesture {
  const armed = useSharedValue(false)
  const trigger = useStableCallback(onTrigger)
  return useMemo(() => {
    const sign = direction === 'left' ? -1 : 1
    // O construtor `Gesture`, e não o usePanGesture: no Android só ele é cancelado quando uma rolagem nativa toma o dedo.
    const gesture = Gesture.Pan()
      .enabled(enabled)
      .maxPointers(1)
      .activeOffsetX(sign * ACTIVE)
      .failOffsetX(-sign * FAIL_BACK)
      .failOffsetY([-FAIL_ACROSS, FAIL_ACROSS])
      .onUpdate((e) => {
        'worklet'
        offset.value = pullOf(e.translationX, direction)
        const now = pullTriggers(e.translationX, 0, direction)
        if (now && !armed.value) scheduleOnRN(tick)
        armed.value = now
      })
      .onEnd((e, success) => {
        'worklet'
        if (success && pullTriggers(e.translationX, e.velocityX, direction)) scheduleOnRN(trigger)
      })
      .onFinalize(() => {
        'worklet'
        armed.value = false
        offset.value = withTiming(0, BACK)
      })
    return testID ? gesture.withTestId(testID) : gesture
  }, [direction, enabled, testID, offset, armed, trigger])
}
