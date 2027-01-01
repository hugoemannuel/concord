import { useMemo, useState, type Ref } from 'react'
import { ScrollView, type LayoutChangeEvent, type ScrollViewInstance, type ScrollViewProps } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useHasSheetHost } from './sheet/sheetHost'

/** Menos que o arrasto da SwipeAction precisa: a rolagem fica com o dedo antes, em qualquer velocidade. */
const CLAIM_X = 6
const FAIL_Y = 12

type SideScrollProps = Omit<ScrollViewProps, 'horizontal'> & { ref?: Ref<ScrollViewInstance> }

function Claiming({ testID, onLayout, onContentSizeChange, ...props }: SideScrollProps) {
  const [width, setWidth] = useState(0)
  const [content, setContent] = useState(0)
  const overflows = content > width + 1
  const gesture = useMemo(() => {
    const claim = Gesture.Pan().enabled(overflows).activeOffsetX([-CLAIM_X, CLAIM_X]).failOffsetY([-FAIL_Y, FAIL_Y])
    return Gesture.Simultaneous(Gesture.Native(), testID ? claim.withTestId(testID) : claim)
  }, [overflows, testID])
  const measured = (e: LayoutChangeEvent): void => {
    setWidth(e.nativeEvent.layout.width)
    onLayout?.(e)
  }
  const resized = (w: number, h: number): void => {
    setContent(w)
    onContentSizeChange?.(w, h)
  }
  return (
    <GestureDetector gesture={gesture}>
      <ScrollView keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} {...props} horizontal testID={testID} onLayout={measured} onContentSizeChange={resized} />
    </GestureDetector>
  )
}

/**
 * Rolagem para o lado dentro de algo que também se arrasta (a mensagem que responde, a tela que volta): se há o que
 * rolar, arrastar aqui só rola. Se o conteúdo cabe, o arrasto é de quem está em volta. Toda faixa que rola para o lado
 * usa este componente; numa FlatList, em `renderScrollComponent`.
 */
export function SideScroll(props: SideScrollProps) {
  // Fora do SheetProvider não há raiz de gestos garantida, nem SwipeAction ligada.
  return useHasSheetHost() ? <Claiming {...props} /> : <ScrollView keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} {...props} horizontal />
}
