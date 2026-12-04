import { Ionicons } from '@expo/vector-icons'
import { useRef, type ReactNode } from 'react'
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import { formatDuration, type PickedFile } from '../lib/attachments'

/** Quanto o dedo precisa sair do botão para "fora" (soltar cancela). */
const CANCEL_DISTANCE = 80

interface VoiceRecordSlotProps {
  /** Mostra o microfone (nada para mandar); senão o slot só guarda o campo. */
  showMic: boolean
  disabled?: boolean
  onRecorded: (file: PickedFile) => void
  /** O campo de texto: enquanto grava, a faixa de gravação fica no lugar dele. */
  children: ReactNode
}

/** Faixa no lugar do campo: bolinha vermelha, tempo e a dica do desktop. */
function RecordingBar({ elapsed, inside }: { elapsed: number; inside: boolean }) {
  return (
    <View accessibilityLiveRegion="polite" style={[styles.bar, !inside && styles.barCancel]}>
      <View style={styles.dot} />
      <Text style={styles.time}>{formatDuration(elapsed)}</Text>
      <Text style={[styles.hint, !inside && styles.hintCancel]} numberOfLines={1}>
        {inside ? 'Solte para enviar · arraste para fora para cancelar' : 'Solte para cancelar'}
      </Text>
    </View>
  )
}

/** Campo de envio com o microfone: segurar grava, soltar em cima envia, arrastar para fora e soltar cancela. */
export function VoiceRecordSlot({ showMic, disabled, onRecorded, children }: VoiceRecordSlotProps) {
  const voice = useVoiceRecorder(onRecorded)
  const origin = useRef({ x: 0, y: 0 })
  const move = (e: GestureResponderEvent): void => {
    const dx = e.nativeEvent.pageX - origin.current.x
    const dy = e.nativeEvent.pageY - origin.current.y
    if (Math.hypot(dx, dy) > CANCEL_DISTANCE) voice.leave()
    else voice.enter()
  }
  return (
    <>
      {voice.recording ? <RecordingBar elapsed={voice.elapsed} inside={voice.inside} /> : null}
      {/* O campo nunca sai do lugar na árvore (senão perde o foco e o teclado fecha): gravando, só some. */}
      <View style={voice.recording ? styles.hidden : styles.field}>{children}</View>
      {showMic || voice.recording ? (
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel="Gravar áudio"
          accessibilityHint="Segure para gravar e solte para enviar"
          accessibilityState={{ disabled: Boolean(disabled) }}
          onStartShouldSetResponder={() => !disabled}
          onResponderGrant={(e) => {
            origin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
            voice.press()
          }}
          onResponderMove={move}
          onResponderRelease={voice.release}
          onResponderTerminate={() => {
            voice.leave()
            voice.release()
          }}
          style={[styles.mic, voice.recording && styles.micOn, disabled && styles.off]}
        >
          <Ionicons name="mic" size={22} color={voice.recording ? colors.white : colors.interactiveNormal} />
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  field: { flex: 1 },
  hidden: { display: 'none' },
  bar: { flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgInput },
  barCancel: { backgroundColor: 'rgba(218,62,68,0.15)' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red },
  time: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  hint: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs },
  hintCancel: { color: colors.textDanger, fontWeight: '600' },
  mic: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: colors.red, transform: [{ scale: 1.15 }] },
  off: { opacity: 0.4 }
})
