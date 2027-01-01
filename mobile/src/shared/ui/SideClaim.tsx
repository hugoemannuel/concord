import type { ReactElement } from 'react'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { useHasSheetHost } from './sheet/sheetHost'

/** Menos que o arrasto da SwipeAction precisa. */
const CLAIM_X = 6
const FAIL_Y = 12

function Claiming({ children }: { children: ReactElement }) {
  // Sem tirar o toque do React Native (`cancelsJSResponder`): quem segue o dedo é o controle. E com o usePanGesture, que,
  // ao contrário do construtor, não é cancelado quando o controle avisa o Android de que o dedo é dele.
  const claim = usePanGesture({ activeOffsetX: [-CLAIM_X, CLAIM_X], failOffsetY: [-FAIL_Y, FAIL_Y], cancelsJSResponder: false, testID: 'dedo-do-controle' })
  return <GestureDetector gesture={claim}>{children}</GestureDetector>
}

/**
 * Em volta de um controle que se arrasta para o lado (régua, volume, matiz): a tela que volta não toma o dedo. O `true` do
 * `onResponderGrant` chega tarde num arrasto rápido, porque passa pelo JavaScript; isto é resolvido na hora.
 */
export function SideClaim({ children }: { children: ReactElement }) {
  // Fora do SheetProvider não há raiz de gestos garantida, nem tela que volte.
  return useHasSheetHost() ? <Claiming>{children}</Claiming> : children
}
