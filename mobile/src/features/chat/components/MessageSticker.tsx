import { useState } from 'react'
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native'
import { colors, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { MessageSticker as Sticker } from '../api/messages'
import { useStickerSrc } from '../hooks/useStickerSrc'
import { MediaNotice } from './attachments/MediaNotice'

const SIZE = 144

/** Figurinha: 144 dp, baixada com o token de mídia (igual ao desktop). Sem a imagem, fica o :nome: no mesmo espaço. */
export function MessageSticker({ sticker }: { sticker: Sticker }) {
  const { src, failed: tokenFailed } = useStickerSrc(sticker.id)
  const [imageFailed, setImageFailed] = useState(false)
  const failed = tokenFailed || imageFailed

  if (failed) return <MediaNotice text={`:${sticker.name}:`} size={SIZE} />
  if (!src) {
    return (
      <View style={[styles.box, styles.loading]}>
        <ActivityIndicator size="small" color={colors.textMuted} />
      </View>
    )
  }
  return <Image source={{ uri: src }} accessibilityLabel={sticker.name} style={styles.box} resizeMode="contain" onError={() => setImageFailed(true)} />
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, marginVertical: spacing.xs },
  loading: { borderRadius: radius.md, backgroundColor: veil(0.05), alignItems: 'center', justifyContent: 'center' }
})
