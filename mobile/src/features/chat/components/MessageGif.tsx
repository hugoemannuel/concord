import { useMemo, useState } from 'react'
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import type { GifMetadata } from '../api/messages'
import { useGifFavorites } from '../hooks/useGifFavorites'
import { fitGif } from '../lib/attachments'
import { gifFromMessage } from '../lib/gifFavorites'
import { MediaNotice } from './attachments/MediaNotice'
import { GifFavoriteButton } from './GifFavoriteButton'

interface MessageGifProps {
  gifUrl: string
  metadata?: GifMetadata | null
}

/** A estrela no canto do GIF; URL sem id conhecido não dá para favoritar. */
function FavoriteStar({ gifUrl, metadata }: MessageGifProps) {
  const gif = useMemo(() => gifFromMessage(gifUrl, metadata), [gifUrl, metadata])
  const { favorites, toggle } = useGifFavorites(gif !== null)
  if (!gif) return null
  return <GifFavoriteButton gif={gif} favorite={favorites.some((f) => f.id === gif.id)} onToggle={(g) => void toggle(g)} />
}

/** GIF: caixa na proporção, selo "GIF" no canto e aviso se não carregar (igual ao desktop). */
export function MessageGif({ gifUrl, metadata }: MessageGifProps) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const box = fitGif(metadata?.width, metadata?.height) ?? { width: 240, height: 180 }
  if (failed) return <MediaNotice text="GIF indisponível" {...box} />
  return (
    <View style={[styles.box, box]}>
      <Image source={{ uri: gifUrl }} accessibilityLabel="GIF" style={styles.image} resizeMode="cover" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
      {loaded ? null : <ActivityIndicator style={styles.loading} color={colors.white} />}
      <View style={styles.badge} pointerEvents="none">
        <Text style={styles.badgeText}>GIF</Text>
      </View>
      <FavoriteStar gifUrl={gifUrl} metadata={metadata} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { marginVertical: spacing.xs, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.3)', maxWidth: '100%' },
  image: { width: '100%', height: '100%' },
  badge: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  loading: { ...StyleSheet.absoluteFill }
})
