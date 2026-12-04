import { Ionicons } from '@expo/vector-icons'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { linkPreviewImageUrl, type LinkPreview } from '../api/linkPreviews'
import { safeEmbedColor, youtubeWatchUrl } from '../lib/embedView'

const open = (url: string): void => void Linking.openURL(url).catch(() => {})

/** A imagem do cartão; no vídeo do YouTube, com o botão de play (abre no YouTube). */
function EmbedMedia({ preview }: { preview: LinkPreview }) {
  const watch = youtubeWatchUrl(preview.youtube_id)
  const image = preview.image_id ? <Image source={{ uri: linkPreviewImageUrl(preview.image_id) }} style={styles.image} resizeMode="cover" /> : null
  if (!watch) return image
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Assistir no YouTube: ${preview.title ?? 'vídeo'}`} onPress={() => open(watch)} style={styles.video}>
      {image ?? <View style={styles.image} />}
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
    <View style={[styles.card, color ? { borderLeftColor: color } : null, onRemove ? styles.withRemove : null]}>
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
  card: {
    marginTop: spacing.xs,
    maxWidth: 432,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.borderStrong,
    backgroundColor: colors.bgSurface
  },
  withRemove: { paddingRight: 44 },
  site: { color: colors.textMuted, fontSize: fontSize.xs },
  title: { color: colors.textLink, fontSize: fontSize.md, fontWeight: '600' },
  description: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  image: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: colors.bgTertiary },
  video: { justifyContent: 'center', alignItems: 'center' },
  play: { position: 'absolute', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  remove: { position: 'absolute', top: 0, right: 0 }
})
