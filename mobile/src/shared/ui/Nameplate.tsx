import { Image, StyleSheet, View } from 'react-native'
import { nameplateFade } from '../lib/cosmetics'
import { mediaSrc } from '../lib/mediaUrl'

interface NameplateProps {
  /** Faixa efetiva (`nameplate_url` do payload); sem ela, nada. */
  url: string | null | undefined
  /** Cor do fundo da lista, de onde sai o degradê. */
  fade: string
}

/**
 * Faixa (#482): a imagem atrás do nome, numa linha de lista. Vai como primeiro filho da linha (que
 * precisa de `overflow: hidden`): fica por baixo do conteúdo. Sem hover no toque, a lista mostra só o
 * quadro parado, como o desktop fora do hover.
 */
export function Nameplate({ url, fade }: NameplateProps) {
  const src = mediaSrc(url, { animate: false })
  if (!src) return null
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Image testID="nameplate-image" source={{ uri: src }} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <View testID="nameplate-fade" style={[StyleSheet.absoluteFill, { backgroundImage: nameplateFade(fade) }]} />
    </View>
  )
}
