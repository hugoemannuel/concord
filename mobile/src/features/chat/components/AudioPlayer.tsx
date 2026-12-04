import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { Attachment } from '../api/messages'
import { useInlineAudio } from '../hooks/useInlineAudio'
import { formatDuration, playableDuration } from '../lib/attachments'

/** Tocador de áudio dentro da mensagem (o AudioPlayer do desktop): play/pausa, barra e tempo. */
export function AudioPlayer({ attachment }: { attachment: Attachment }) {
  const audio = useInlineAudio(attachment.id)
  const total = playableDuration(audio.duration, attachment.duration_ms)
  const fraction = total ? Math.min(1, audio.current / total) : 0
  const time = audio.failed ? 'Indisponível' : `${formatDuration(audio.current * 1000)} / ${total ? formatDuration(total * 1000) : '--:--'}`
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={audio.playing ? 'Pausar' : 'Tocar'}
          accessibilityState={{ disabled: audio.failed }}
          disabled={audio.failed}
          onPress={audio.toggle}
          style={[styles.play, audio.failed && styles.off]}
        >
          {audio.loading ? <ActivityIndicator size="small" color={colors.white} /> : <Ionicons name={audio.playing ? 'pause' : 'play'} size={18} color={colors.white} />}
        </Pressable>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
        </View>
        <Text style={styles.time}>{time}</Text>
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {attachment.filename}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { maxWidth: 360 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH + 4, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: 'rgba(255,255,255,0.05)' },
  play: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
  off: { opacity: 0.4 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.1)' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.textBrand },
  time: { color: colors.textSecondary, fontSize: fontSize.xs, fontVariant: ['tabular-nums'] },
  name: { marginTop: 2, color: colors.textFaint, fontSize: 11 }
})
