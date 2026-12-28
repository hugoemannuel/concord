import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { Attachment } from '../api/messages'
import { useInlineAudio } from '../hooks/useInlineAudio'
import { formatDuration, playableDuration } from '../lib/attachments'
import { AudioSeekBar } from './AudioSeekBar'

/** Tocador de áudio dentro da mensagem (o AudioPlayer do desktop): play/pausa, a barra (tocar ou arrastar pula) e o tempo. */
export function AudioPlayer({ attachment }: { attachment: Attachment }) {
  const audio = useInlineAudio(attachment.id, attachment.url)
  const total = playableDuration(audio.duration, attachment.duration_ms)
  const label = audio.failed ? 'Tentar de novo' : audio.playing ? 'Pausar' : 'Tocar'
  const time = audio.failed ? 'Indisponível' : `${formatDuration(audio.current * 1000)} / ${total ? formatDuration(total * 1000) : '--:--'}`
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          hitSlop={4}
          onPress={audio.failed ? audio.retry : audio.toggle}
          style={styles.play}
        >
          {audio.loading ? <ActivityIndicator size="small" color={colors.white} /> : <Ionicons name={audio.failed ? 'refresh' : audio.playing ? 'pause' : 'play'} size={18} color={colors.white} />}
        </Pressable>
        <AudioSeekBar current={audio.current} total={audio.failed ? null : (total ?? null)} onSeek={audio.seek} />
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
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH + 4, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  play: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
  time: { color: colors.textSecondary, fontSize: fontSize.xs, fontVariant: ['tabular-nums'] },
  name: { marginTop: 2, color: colors.textFaint, fontSize: 11 }
})
