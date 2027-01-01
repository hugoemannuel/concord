import { use, useMemo, useState, type Ref } from 'react'
import { ScrollView, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ScrollViewProps } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'
import { usePull } from '../hooks/usePull'
import { useHasSheetHost } from './sheet/sheetHost'
import { SwipeAroundContext } from './SwipeAction'

/** Menos que o arrasto da SwipeAction precisa, e que a rolagem do Android (8): quem decide é daqui, em qualquer velocidade. */
const CLAIM_X = 6
const FAIL_Y = 12
/** Este lado não é da rolagem. */
const NEVER = 10_000

type SideScrollProps = Omit<ScrollViewProps, 'horizontal'> & { ref?: Ref<ScrollViewInstance> }

const nothing = (): void => {}

/** Na ponta esquerda não há o que rolar para lá: o dedo que vai para a direita é da tela que volta, se houver uma em volta. */
function useLeaveGesture(free: boolean, testID: string | undefined) {
  const around = use(SwipeAroundContext)
  const back = around?.direction === 'right' ? around : null
  const still = useSharedValue(0)
  const leaves = free && back !== null
  const gesture = usePull({ direction: 'right', offset: back?.offset ?? still, onTrigger: back?.trigger ?? nothing, enabled: leaves, active: CLAIM_X, testID: testID && `${testID}-sair` })
  return { leaves, gesture }
}

function Claiming({ testID, onLayout, onContentSizeChange, onScroll, ...props }: SideScrollProps) {
  const [width, setWidth] = useState(0)
  const [content, setContent] = useState(0)
  const [atStart, setAtStart] = useState(true)
  const overflows = content > width + 1
  const { leaves, gesture: leave } = useLeaveGesture(overflows && atStart, testID)
  const gesture = useMemo(() => {
    const claim = Gesture.Pan()
      .enabled(overflows)
      .activeOffsetX([-CLAIM_X, leaves ? NEVER : CLAIM_X])
      .failOffsetY([-FAIL_Y, FAIL_Y])
    return Gesture.Race(leave, Gesture.Simultaneous(Gesture.Native(), testID ? claim.withTestId(testID) : claim))
  }, [overflows, leaves, leave, testID])
  const measured = (e: LayoutChangeEvent): void => {
    setWidth(e.nativeEvent.layout.width)
    onLayout?.(e)
  }
  const resized = (w: number, h: number): void => {
    setContent(w)
    onContentSizeChange?.(w, h)
  }
  const scrolled = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    setAtStart(e.nativeEvent.contentOffset.x <= 1)
    onScroll?.(e)
  }
  return (
    <GestureDetector gesture={gesture}>
      <ScrollView keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} {...props} horizontal testID={testID} onLayout={measured} onContentSizeChange={resized} onScroll={scrolled} />
    </GestureDetector>
  )
}

/**
 * Rolagem para o lado dentro de algo que também se arrasta (a mensagem que responde, a tela que volta): se há o que
 * rolar, arrastar aqui só rola. Se o conteúdo cabe, o arrasto é de quem está em volta; e, parada na ponta esquerda,
 * arrastar para a direita volta a tela. Toda faixa que rola para o lado usa este componente; numa FlatList, em
 * `renderScrollComponent`.
 */
export function SideScroll(props: SideScrollProps) {
  // Fora do SheetProvider não há raiz de gestos garantida, nem SwipeAction ligada.
  return useHasSheetHost() ? <Claiming {...props} /> : <ScrollView keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} {...props} horizontal />
}
