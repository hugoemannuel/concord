import { useRef, type ReactNode } from 'react'
import { StyleSheet, View, type GestureResponderEvent, type StyleProp, type ViewProps, type ViewStyle } from 'react-native'

type A11yProps = Pick<ViewProps, 'accessibilityRole' | 'accessibilityLabel' | 'accessibilityValue' | 'accessibilityActions' | 'onAccessibilityAction'>

interface DragPadProps extends A11yProps {
  /** Onde o dedo está, de 0 a 1 nos dois eixos (fora da área, fica na borda). */
  onPoint: (x: number, y: number) => void
  /** Só de lado: arrastar para cima ou para baixo rola a tela, e `onCancel` desfaz o que o toque mudou. */
  horizontal?: boolean
  onCancel?: () => void
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))

/** Uma área em que se toca ou arrasta o dedo para escolher um ponto. */
export function DragPad({ onPoint, horizontal = false, onCancel, style, children, ...a11y }: DragPadProps) {
  const size = useRef({ width: 0, height: 0 })
  const report = ({ nativeEvent }: GestureResponderEvent): void => {
    const { width, height } = size.current
    if (width > 0 && height > 0) onPoint(clamp01(nativeEvent.locationX / width), clamp01(nativeEvent.locationY / height))
  }
  return (
    <View
      accessible
      {...a11y}
      onLayout={(e) => (size.current = e.nativeEvent.layout)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => horizontal}
      onResponderGrant={(e) => {
        report(e)
        // true: a tela não rola enquanto o dedo arrasta aqui.
        return !horizontal
      }}
      onResponderMove={report}
      onResponderTerminate={onCancel}
      style={style}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {children}
      </View>
    </View>
  )
}
