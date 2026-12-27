import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { nameplateFade } from '../lib/cosmetics'

interface PlateLayerProps {
  /** Cor do fundo da lista, de onde sai o degradê; sem ela, a arte aparece inteira. */
  fade?: string
  testID?: string
  children: ReactNode
}

/**
 * Camada de arte atrás do conteúdo: primeiro filho de quem a recebe (que precisa de `overflow: hidden`),
 * sem pegar toque nem ser lida pelo leitor de tela.
 */
export function PlateLayer({ fade, testID, children }: PlateLayerProps) {
  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {children}
      {fade ? <View testID="nameplate-fade" style={[StyleSheet.absoluteFill, { backgroundImage: nameplateFade(fade) }]} /> : null}
    </View>
  )
}
