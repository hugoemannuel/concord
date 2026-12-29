import { useState } from 'react'
import { Image, Pressable, StyleSheet, type ImageStyle, type StyleProp } from 'react-native'
import { colors, radius } from '../../../shared/theme/tokens'
import { MediaLightbox } from '../../chat/components/MediaLightbox'
import { remoteImage } from '../../chat/lib/chatFiles'
import type { EmbedImageView } from '../lib/embedView'

const MAX_HEIGHT = 300
/** Enquanto não se sabe o tamanho: o servidor nem sempre manda. */
const GUESS = 16 / 9

/** Largura e proporção para caber na altura máxima sem esticar uma imagem pequena. */
export function imageFit(size: { width: number; height: number } | null): { aspectRatio: number; maxWidth?: number } {
  if (!size) return { aspectRatio: GUESS }
  const aspectRatio = size.width / size.height
  return { aspectRatio, maxWidth: Math.min(size.width, MAX_HEIGHT * aspectRatio) }
}

const sizeOf = ({ width, height }: { width?: number; height?: number }): { width: number; height: number } | null => (width && height ? { width, height } : null)

interface EmbedImageProps {
  image: EmbedImageView
  /** Nome da imagem para o leitor de tela. */
  label: string
  /** Miniatura quadrada, no canto do cartão. */
  thumbnail?: boolean
}

/** Imagem do cartão; tocar abre em tela cheia. Se não carregar, some. */
export function EmbedImage({ image, label, thumbnail = false }: EmbedImageProps) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [size, setSize] = useState(() => sizeOf(image))
  if (failed) return null
  const shape: StyleProp<ImageStyle> = thumbnail ? styles.thumbnail : [styles.image, imageFit(size)]
  return (
    <>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Abrir ${label}`} onPress={() => setOpen(true)} style={thumbnail ? undefined : styles.frame}>
        <Image
          source={{ uri: image.src }}
          resizeMode={thumbnail ? 'cover' : 'contain'}
          onLoad={(e) => setSize((known) => known ?? sizeOf(e.nativeEvent.source))}
          onError={() => setFailed(true)}
          style={shape}
        />
      </Pressable>
      {open ? <MediaLightbox images={[{ file: remoteImage(image.src, label), width: size?.width, height: size?.height }]} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  frame: { width: '100%' },
  image: { width: '100%', borderRadius: radius.md, backgroundColor: colors.bgAccent },
  thumbnail: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.bgAccent }
})
