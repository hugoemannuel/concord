import { Ionicons } from '@expo/vector-icons'
import { createContext, useMemo, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { usePull } from '../hooks/usePull'
import { useStableCallback } from '../hooks/useStableCallback'
import { PULL_TRIGGER, type SwipeSide } from '../lib/swipeAction'
import { colors, radius, spacing } from '../theme/tokens'
import { useHasSheetHost } from './sheet/sheetHost'

/** O gesto em volta, para a faixa parada na ponta (SideScroll) passar o dedo a ele. */
export interface SwipeAround {
  direction: SwipeSide
  offset: SharedValue<number>
  trigger: () => void
}
export const SwipeAroundContext = createContext<SwipeAround | null>(null)

interface SwipeActionProps {
  direction: SwipeSide
  /** Aparece no espaço que o conteúdo abre. */
  icon: keyof typeof Ionicons.glyphMap
  onTrigger: () => void
  enabled?: boolean
  /** Sem o que fazer agora (a conversa já lida): arrastar não age nem conta como toque. */
  idle?: boolean
  testID?: string
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

function Swipeable({ direction, icon, onTrigger, enabled = true, idle = false, testID, style, children }: SwipeActionProps) {
  const offset = useSharedValue(0)
  const trigger = useStableCallback(onTrigger)
  const pan = usePull({ direction, offset, onTrigger: trigger, enabled, idle, testID })
  const around = useMemo(() => (enabled ? { direction, offset, trigger } : null), [enabled, direction, offset, trigger])
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }))
  const hint = useAnimatedStyle(() => {
    const progress = idle ? 0 : Math.min(1, Math.abs(offset.value) / PULL_TRIGGER)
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
          <SwipeAroundContext value={around}>{children}</SwipeAroundContext>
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
