import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap'
import { FootHost } from './PinnedFoot'
import { useScreenInFront } from './sheet/sheetHost'

/** Tela inteira que encolhe com o teclado: o campo com o cursor não fica atrás dele, com ou sem faixa no topo. */
export function KeyboardScreen({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  // Com uma folha ou outra tela por cima, o teclado é dela: esta não se mexe.
  const { ref, overlap, onLayout } = useKeyboardOverlap(useScreenInFront())
  return (
    <View ref={ref} onLayout={onLayout} style={[style, overlap > 0 && { paddingBottom: overlap }]}>
      <FootHost>{children}</FootHost>
    </View>
  )
}
