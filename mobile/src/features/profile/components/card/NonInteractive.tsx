import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

interface NonInteractiveProps {
  testID: string
  /** Onde a camada fica e a opacidade dela (sem isso, cobre o cartão todo). */
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/**
 * Camada decorativa sobre ou sob o conteúdo do cartão: não recebe toque (os links continuam tocáveis) e não
 * aparece para o leitor de tela. É um View, e não só props no Canvas, para não depender de como o Skia trata
 * pointerEvents na view nativa.
 */
export function NonInteractive({ testID, style, children }: NonInteractiveProps) {
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, style]}
    >
      {children}
    </View>
  )
}
