import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { linkPreviewImageUrl, type LinkPreview } from '../api/linkPreviews'
import { safeEmbedColor, youtubeEmbedSrc } from '../lib/embedView'
import { embedStyles } from './embedStyles'
import { YoutubePlayer } from './YoutubePlayer'

const open = (url: string): void => void Linking.openURL(url).catch(() => {})

/** A imagem do cartão, no lugar dela desde o começo; se não carregar, o lugar fica com o ícone. */
function EmbedImage({ imageId }: { imageId: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <View style={[embedStyles.image, styles.video]}>
        <Ionicons name="image-outline" size={28} color={colors.textFaint} />
      </View>
    )
  }
  return <Image source={{ uri: linkPreviewImageUrl(imageId) }} style={embedStyles.image} resizeMode="cover" onError={() => setFailed(true)} testID="previa-imagem" />
}

/** A imagem do cartão; no vídeo do YouTube, com o botão de play: tocar nele troca a imagem pelo player. */
function EmbedMedia({ preview }: { preview: LinkPreview }) {
  const [playing, setPlaying] = useState(false)
  const player = youtubeEmbedSrc(preview.youtube_id)
  const image = preview.image_id ? <EmbedImage imageId={preview.image_id} /> : null
  if (!player) return image
  if (playing) return <YoutubePlayer src={player} title={preview.title ?? 'Vídeo do YouTube'} />
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Reproduzir vídeo" onPress={() => setPlaying(true)} style={[embedStyles.image, styles.video]}>
      {image}
      <View style={styles.play}>
        <Ionicons name="play" size={28} color={colors.white} />
      </View>
    </Pressable>
  )
}

/**
 * Cartão de prévia de um link, como no desktop: faixa na cor do site, nome do site, título (abre fora), descrição
 * e imagem. O X (onRemove) só vem para o autor da mensagem.
 */
export function LinkEmbed({ preview, onRemove }: { preview: LinkPreview; onRemove?: () => void }) {
  const color = safeEmbedColor(preview.color)
  return (
    <View style={[embedStyles.card, color ? { borderLeftColor: color } : null, onRemove ? styles.withRemove : null]}>
      {preview.site_name ? (
        <Text style={styles.site} numberOfLines={1}>
          {preview.site_name}
        </Text>
      ) : null}
      {preview.title ? (
        <Text accessibilityRole="link" style={styles.title} onPress={() => open(preview.url)}>
          {preview.title}
        </Text>
      ) : null}
      {preview.description ? (
        <Text style={styles.description} numberOfLines={3}>
          {preview.description}
        </Text>
      ) : null}
      <EmbedMedia preview={preview} />
      {onRemove ? (
        <View style={styles.remove}>
          <IconButton icon="close" label="Remover prévias" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  withRemove: { paddingRight: 44 },
  site: { color: colors.textMuted, fontSize: fontSize.xs },
  title: { color: colors.textLink, fontSize: fontSize.md, fontWeight: '600' },
  description: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  video: { justifyContent: 'center', alignItems: 'center' },
  play: { position: 'absolute', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  remove: { position: 'absolute', top: 0, right: 0 }
})
