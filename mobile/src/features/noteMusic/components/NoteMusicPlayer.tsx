import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { StyleSheet, Text } from 'react-native'
import { useScreenSeen } from '../../../shared/hooks/useScreenSeen'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { Touchable } from '../../../shared/ui/Touchable'
import { clock, noteMusicSrc, type NoteMusic } from '../lib/noteMusic'
import { useNoteMusicPlayer } from '../store/noteMusicPlayerStore'

/**
 * A música da nota: a linha inteira toca e para. Só toca no toque, e para quando sai da tela (o perfil fechou, outra
 * tela abriu por cima ou a música mudou). `tint`: a cor do texto no balão claro do cartão.
 */
export function NoteMusicPlayer({ music, tint = colors.textNormal }: { music: NoteMusic; tint?: string }) {
  const src = noteMusicSrc(music.url)
  const playing = useNoteMusicPlayer((s) => s.playing === music.url)
  const seen = useScreenSeen()
  useEffect(() => {
    if (seen) return () => useNoteMusicPlayer.getState().stop(music.url)
    return undefined
  }, [music.url, seen])
  if (!src) return null
  return (
    <Touchable
      accessibilityLabel={playing ? `Parar ${music.title}` : `Tocar ${music.title}`}
      onPress={() => useNoteMusicPlayer.getState().toggle(music.url, { src, startMs: 0, lengthMs: music.duration_ms })}
      style={styles.row}
    >
      <Ionicons name={playing ? 'pause-circle' : 'play-circle'} size={24} color={tint} />
      <Text numberOfLines={1} style={[styles.title, { color: tint }]}>
        {music.title}
      </Text>
      <Text style={[styles.time, { color: tint }]}>{clock(music.duration_ms)}</Text>
    </Touchable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { flexShrink: 1, fontSize: fontSize.xs },
  time: { fontSize: fontSize.xs, opacity: 0.75, fontVariant: ['tabular-nums'] }
})
