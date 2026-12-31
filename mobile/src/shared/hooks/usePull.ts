import { useMemo } from 'react'
import { Vibration } from 'react-native'
import { Gesture, type LegacyPanGesture } from 'react-native-gesture-handler'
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

/** Quanto o gesto anda no sentido dele e quando desiste. */
function panToward(direction: SwipeDirection): LegacyPanGesture {
  if (direction === 'down') return Gesture.Pan().activeOffsetY(ACTIVE).failOffsetY(-FAIL_BACK).failOffsetX([-FAIL_ACROSS, FAIL_ACROSS])
  const sign = direction === 'left' ? -1 : 1
  return Gesture.Pan().activeOffsetX(sign * ACTIVE).failOffsetX(-sign * FAIL_BACK).failOffsetY([-FAIL_ACROSS, FAIL_ACROSS])
}

interface PullOptions {
  direction: SwipeDirection
  /** Quanto o conteúdo saiu do lugar: quem chama desenha. */
  offset: SharedValue<number>
  onTrigger: () => void
  enabled?: boolean
  testID?: string
}

/** O gesto de arrastar e soltar para agir: o conteúdo segue o dedo, o celular vibra quando já vale e ele volta ao lugar. */
export function usePull({ direction, offset, onTrigger, enabled = true, testID }: PullOptions): LegacyPanGesture {
  const armed = useSharedValue(false)
  const trigger = useStableCallback(onTrigger)
  return useMemo(() => {
    const vertical = direction === 'down'
    // O construtor `Gesture`, e não o usePanGesture: no Android só ele é cancelado quando uma rolagem nativa toma o dedo.
    const gesture = panToward(direction)
      .enabled(enabled)
      .maxPointers(1)
      .onUpdate((e) => {
        'worklet'
        const moved = vertical ? e.translationY : e.translationX
        offset.value = pullOf(moved, direction)
        const now = pullTriggers(moved, 0, direction)
        if (now && !armed.value) scheduleOnRN(tick)
        armed.value = now
      })
      .onEnd((e, success) => {
        'worklet'
        const moved = vertical ? e.translationY : e.translationX
        const speed = vertical ? e.velocityY : e.velocityX
        if (success && pullTriggers(moved, speed, direction)) scheduleOnRN(trigger)
      })
      .onFinalize(() => {
        'worklet'
        armed.value = false
        offset.value = withTiming(0, BACK)
      })
    return testID ? gesture.withTestId(testID) : gesture
  }, [direction, enabled, testID, offset, armed, trigger])
}
