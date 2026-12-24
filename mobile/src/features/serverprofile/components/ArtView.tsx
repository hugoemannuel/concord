import type { ReactNode } from 'react'
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import type { ServerArt } from '../api/serverProfile'
import { artLook } from '../lib/serverArt'

/** Um fundo do servidor (banner, topo da lista): a imagem ou o degradê, com o conteúdo por cima. */
export function ArtView({ art, animate = true, style, children }: { art: ServerArt; animate?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { image, gradient } = artLook(art, animate)
  return (
    <View style={[styles.box, gradient ? { backgroundImage: gradient } : null, style]}>
      {image ? <Image testID="art-image" source={{ uri: image }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } })
