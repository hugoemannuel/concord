import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { usePull } from '../hooks/usePull'
import { PULL_TRIGGER, type SwipeDirection } from '../lib/swipeAction'
import { colors, radius, spacing } from '../theme/tokens'
import { useHasSheetHost } from './sheet/sheetHost'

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

function Swipeable({ direction, icon, onTrigger, enabled, testID, style, children }: SwipeActionProps) {
  const offset = useSharedValue(0)
  const pan = usePull({ direction, offset, onTrigger, enabled, testID })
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
