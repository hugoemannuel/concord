import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useLocalAudio } from '../../hooks/useLocalAudio'
import { formatDuration, type PickedFile } from '../../lib/attachments'

interface VoiceReviewBarProps {
  file: PickedFile
  /** Sem internet, enviando ou esperando a vez no modo lento. */
  disabled?: boolean
  onDiscard: () => void
  onSend: () => void
}

/** A gravação pronta, no lugar do campo: ouvir, descartar ou enviar. */
export function VoiceReviewBar({ file, disabled = false, onDiscard, onSend }: VoiceReviewBarProps) {
  const audio = useLocalAudio(file.uri)
  const total = file.duration_ms ?? 0
  const fraction = total ? Math.min(1, audio.current / total) : 0
  return (
    <>
      <IconButton icon="trash-outline" label="Descartar gravação" onPress={onDiscard} />
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel={audio.playing ? 'Pausar' : 'Tocar'} onPress={audio.toggle} style={styles.play}>
          <Ionicons name={audio.playing ? 'pause' : 'play'} size={20} color={colors.textStrong} />
        </Pressable>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
        </View>
        <Text style={styles.time}>{formatDuration(audio.current || total)}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Enviar gravação" accessibilityState={{ disabled }} disabled={disabled} onPress={onSend} style={({ pressed }) => [styles.send, pressed && styles.pressed, disabled && styles.off]}>
        <Ionicons name="send" size={18} color={colors.white} />
      </Pressable>
    </>
  )
}

const styles = StyleSheet.create({
  bar: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgInput },
  play: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: veil(0.1) },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.textBrand },
  time: { color: colors.textSecondary, fontSize: fontSize.xs, fontVariant: ['tabular-nums'] },
  send: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
  pressed: { opacity: 0.8 },
  off: { opacity: 0.4 }
})
