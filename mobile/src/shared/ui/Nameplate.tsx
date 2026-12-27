import { Image, StyleSheet } from 'react-native'
import { mediaSrc } from '../lib/mediaUrl'
import { PlateLayer } from './PlateLayer'

interface NameplateProps {
  /** Faixa efetiva (`nameplate_url` do payload); sem ela, nada. */
  url: string | null | undefined
  /** Cor do fundo da lista, de onde sai o degradê; sem ela, a imagem aparece inteira (degrau do pódio). */
  fade?: string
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
    <PlateLayer fade={fade}>
      <Image testID="nameplate-image" source={{ uri: src }} resizeMode="cover" style={StyleSheet.absoluteFill} />
    </PlateLayer>
  )
}
