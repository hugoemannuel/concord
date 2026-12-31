import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, type StyleProp, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useHasSheetHost } from './sheet/sheetHost'

/** Menos que o arrasto da SwipeAction precisa: a rolagem fica com o dedo antes, em qualquer velocidade. */
const CLAIM_X = 6
const FAIL_Y = 12

interface SideScrollProps {
  contentContainerStyle?: StyleProp<ViewStyle>
  testID?: string
  children: ReactNode
}

function Claiming({ contentContainerStyle, testID, children }: SideScrollProps) {
  const [width, setWidth] = useState(0)
  const [content, setContent] = useState(0)
  const overflows = content > width + 1
  const gesture = useMemo(() => {
    const claim = Gesture.Pan().enabled(overflows).activeOffsetX([-CLAIM_X, CLAIM_X]).failOffsetY([-FAIL_Y, FAIL_Y])
    return Gesture.Simultaneous(Gesture.Native(), testID ? claim.withTestId(testID) : claim)
  }, [overflows, testID])
  return (
    <GestureDetector gesture={gesture}>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        testID={testID}
        contentContainerStyle={contentContainerStyle}
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onContentSizeChange={setContent}
      >
        {children}
      </ScrollView>
    </GestureDetector>
  )
}

/**
 * Rolagem para o lado dentro de algo que também se arrasta (SwipeAction): se há o que rolar, arrastar aqui só rola.
 * Se o conteúdo cabe, o arrasto é de quem está em volta.
 */
export function SideScroll(props: SideScrollProps) {
  // Fora do SheetProvider não há raiz de gestos garantida, nem SwipeAction ligada.
  return useHasSheetHost() ? (
    <Claiming {...props} />
  ) : (
    <ScrollView horizontal keyboardShouldPersistTaps="handled" testID={props.testID} contentContainerStyle={props.contentContainerStyle} showsHorizontalScrollIndicator={false}>
      {props.children}
    </ScrollView>
  )
}
