import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { usePull } from '../../../shared/hooks/usePull'
import { useHasSheetHost } from '../../../shared/ui/sheet/sheetHost'

interface CallSwipeActions {
  /** Para baixo: a chamada segue na barrinha. */
  onMinimize: () => void
  /** Para a direita: a lista de canais e conversas. */
  onOpenList?: () => void
  /** Para a esquerda: o chat do canal (chamada direta não tem). */
  onOpenChat: (() => void) | null
}

interface Slide extends CallSwipeActions {
  x: SharedValue<number>
  y: SharedValue<number>
}

const SlideContext = createContext<Slide | null>(null)
const nothing = (): void => {}

interface CallSwipeProps extends CallSwipeActions {
  style: StyleProp<ViewStyle>
  children: ReactNode
}

function Sliding({ onMinimize, onOpenList, onOpenChat, style, children }: CallSwipeProps) {
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const slide = useMemo(() => ({ onMinimize, onOpenList, onOpenChat, x, y }), [onMinimize, onOpenList, onOpenChat, x, y])
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }))
  return (
    <SlideContext value={slide}>
      <Animated.View style={[style, moved]}>{children}</Animated.View>
    </SlideContext>
  )
}

/** A tela da chamada, que segue o dedo. Só se arrasta pelas CallSwipeZone: a live, o som dela e a barra de baixo ficam de fora. */
export function CallSwipe(props: CallSwipeProps) {
  // Fora do SheetProvider não há raiz de gestos garantida.
  return useHasSheetHost() ? <Sliding {...props} /> : <View style={props.style}>{props.children}</View>
}

interface CallSwipeZoneProps {
  name: 'topo' | 'pessoas'
  /** O conteúdo rola para baixo: aqui esse sentido é da rolagem. */
  rolls?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

function Zone({ slide, name, rolls = false, style, children }: CallSwipeZoneProps & { slide: Slide }) {
  const { onMinimize, onOpenList, onOpenChat, x, y } = slide
  const down = usePull({ direction: 'down', offset: y, onTrigger: onMinimize, enabled: !rolls, testID: `chamada-${name}-minimizar` })
  const right = usePull({ direction: 'right', offset: x, onTrigger: onOpenList ?? nothing, enabled: Boolean(onOpenList), testID: `chamada-${name}-lista` })
  const left = usePull({ direction: 'left', offset: x, onTrigger: onOpenChat ?? nothing, enabled: Boolean(onOpenChat), testID: `chamada-${name}-chat` })
  const gesture = useMemo(() => Gesture.Race(down, right, left), [down, right, left])
  return (
    <GestureDetector gesture={gesture}>
      <View collapsable={false} style={style}>
        {children}
      </View>
    </GestureDetector>
  )
}

/** Um pedaço da tela da chamada por onde dá para arrastar. Tudo o que ele faz também está num botão. */
export function CallSwipeZone(props: CallSwipeZoneProps) {
  const slide = useContext(SlideContext)
  return slide ? <Zone {...props} slide={slide} /> : <View style={props.style}>{props.children}</View>
}
