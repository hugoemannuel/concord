import { Ionicons } from '@expo/vector-icons'
import { useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { colors, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import type { PickedFile } from '../lib/attachments'
import { voiceDropAt, type VoiceDrop } from '../lib/voiceDrop'
import { RecordingBar } from './composer/RecordingBar'
import { VoiceReviewBar } from './composer/VoiceReviewBar'

interface VoiceRecordSlotProps {
  /** Mostra o microfone (nada para mandar); senão o slot só guarda o campo. */
  showMic: boolean
  disabled?: boolean
  /** Envia a gravação; diz se foi. Se não foi, ela fica na tela para tentar de novo. */
  onRecorded: (file: PickedFile) => Promise<boolean>
  /** Os botões antes do campo: somem com a gravação, que em 360 px precisa da linha toda. */
  tools?: ReactNode
  /** O campo de texto: enquanto grava, a faixa de gravação fica no lugar dele. */
  children: ReactNode
}

/** Campo de envio com o microfone: segurar grava; soltar envia, para cima ouve antes de enviar, para o lado cancela. */
export function VoiceRecordSlot({ showMic, disabled, onRecorded, tools, children }: VoiceRecordSlotProps) {
  const [review, setReview] = useState<PickedFile | null>(null)
  const [drop, setDrop] = useState<VoiceDrop>('send')
  const send = async (file: PickedFile): Promise<void> => {
    setReview(null)
    if (!(await onRecorded(file))) setReview(file)
  }
  const voice = useVoiceRecorder((file, listenFirst) => (listenFirst ? setReview(file) : void send(file)))
  const origin = useRef({ x: 0, y: 0 })
  const busy = voice.recording || review !== null

  const move = (e: GestureResponderEvent): void => {
    const next = voiceDropAt(e.nativeEvent.pageX - origin.current.x, e.nativeEvent.pageY - origin.current.y)
    setDrop(next)
    if (next === 'cancel') voice.leave()
    else voice.enter(next === 'review')
  }

  return (
    <>
      <View style={busy ? styles.hidden : styles.tools}>{tools}</View>
      {voice.recording ? <RecordingBar elapsed={voice.elapsed} drop={drop} /> : null}
      {review ? <VoiceReviewBar file={review} disabled={disabled} onDiscard={() => setReview(null)} onSend={() => void send(review)} /> : null}
      {/* O campo nunca sai do lugar na árvore (senão perde o foco e o teclado fecha): gravando, só some. */}
      <View style={busy ? styles.hidden : styles.field}>{children}</View>
      {(showMic || voice.recording) && !review ? (
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel="Gravar áudio"
          accessibilityHint="Segure para gravar e solte para enviar"
          accessibilityState={{ disabled: Boolean(disabled) }}
          onStartShouldSetResponder={() => !disabled}
          // `true`: o dedo é do microfone também para o Android, e cancelar arrastando não vira voltar (ScreenShell).
          onResponderGrant={(e) => {
            origin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
            setDrop('send')
            voice.press()
            return true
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
  tools: { flexDirection: 'row', gap: spacing.xs },
  field: { flex: 1, minWidth: 0 },
  hidden: { display: 'none' },
  mic: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: colors.red, transform: [{ scale: 1.15 }] },
  off: { opacity: 0.4 }
})
