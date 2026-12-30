import { Ionicons } from '@expo/vector-icons'
import { useMemo, type ReactNode } from 'react'
import { StyleSheet, Vibration, View, type StyleProp, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useStableCallback } from '../hooks/useStableCallback'
import { PULL_TRIGGER, pullOf, pullTriggers, type SwipeDirection } from '../lib/swipeAction'
import { colors, radius, spacing } from '../theme/tokens'
import { useHasSheetHost } from './sheet/sheetHost'

const BACK = { duration: 180 }
/** O toque curto que avisa: soltar agora vale. */
const TICK_MS = 12
/** Só depois disto na horizontal: a rolagem de dentro (SideScroll) e a barra do áudio pegam o dedo antes. */
const ACTIVE_X = 18
const FAIL_X = 10
const FAIL_Y = 12

interface SwipeActionProps {
  direction: SwipeDirection
  /** Aparece no espaço que o conteúdo abre. */
  icon: keyof typeof Ionicons.glyphMap
  onTrigger: () => void
  enabled?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

const tick = (): void => Vibration.vibrate(TICK_MS)

function Swipeable({ direction, icon, onTrigger, enabled = true, testID, style, children }: SwipeActionProps) {
  const offset = useSharedValue(0)
  const armed = useSharedValue(false)
  const trigger = useStableCallback(onTrigger)
  const pan = useMemo(() => {
    const sign = direction === 'left' ? -1 : 1
    // O construtor `Gesture`, e não o usePanGesture: no Android só ele é cancelado quando uma rolagem nativa toma o dedo.
    const gesture = Gesture.Pan()
      .enabled(enabled)
      .maxPointers(1)
      .activeOffsetX(sign * ACTIVE_X)
      .failOffsetX(-sign * FAIL_X)
      .failOffsetY([-FAIL_Y, FAIL_Y])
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

  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }))
  const hint = useAnimatedStyle(() => {
    const progress = Math.min(1, Math.abs(offset.value) / PULL_TRIGGER)
    return { opacity: progress, transform: [{ scale: 0.6 + progress * 0.4 }] }
  })
  return (
    <View style={style}>
      <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.hint, direction === 'left' ? styles.right : styles.left, hint]}>
        <View style={styles.badge}>
          <Ionicons name={icon} size={18} color={colors.textStrong} />
        </View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View collapsable={false} style={[style, moved]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

/**
 * Arrastar o conteúdo para um lado e soltar para agir: ele segue o dedo, o ícone aparece e o celular vibra quando já
 * vale. É um atalho: a mesma ação sempre existe num botão ou no menu.
 */
export function SwipeAction(props: SwipeActionProps) {
  // Fora do SheetProvider não há raiz de gestos garantida.
  return useHasSheetHost() ? <Swipeable {...props} /> : <View style={props.style}>{props.children}</View>
}

const styles = StyleSheet.create({
  hint: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  left: { left: spacing.md },
  right: { right: spacing.md },
  badge: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.bgAccent }
})
