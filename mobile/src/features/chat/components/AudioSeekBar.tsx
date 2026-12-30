import { useRef, useState } from 'react'
import { StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native'
import { colors, MIN_TOUCH, veil } from '../../../shared/theme/tokens'
import { formatDuration } from '../lib/attachments'

/** Passo do leitor de tela, em segundos. */
const STEP = 5
const ACTIONS = [{ name: 'increment' as const }, { name: 'decrement' as const }]

interface AudioSeekBarProps {
  /** Em segundos. `total` null: a duração ainda não é conhecida e não dá para pular. */
  current: number
  total: number | null
  onSeek: (seconds: number) => void
}

/** A barra do áudio: tocar ou arrastar muda o ponto; enquanto o dedo está nela, a barra segue o dedo. */
export function AudioSeekBar({ current, total, onSeek }: AudioSeekBarProps) {
  const width = useRef(0)
  const [dragging, setDragging] = useState<number | null>(null)
  const played = total ? Math.min(1, current / total) : 0
  const fractionAt = (e: GestureResponderEvent): number => Math.min(1, Math.max(0, e.nativeEvent.locationX / Math.max(1, width.current)))
  const follow = (e: GestureResponderEvent): void => setDragging(fractionAt(e))
  const onAccessibilityAction = ({ nativeEvent }: AccessibilityActionEvent): void => {
    const next = current + (nativeEvent.actionName === 'increment' ? STEP : -STEP)
    if (total) onSeek(Math.min(total, Math.max(0, next)))
  }
  return (
    <View
      testID="audio-barra"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Posição do áudio"
      accessibilityValue={{ text: formatDuration(current * 1000) }}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={onAccessibilityAction}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => total !== null}
      // A lista não toma o dedo no meio do arraste.
      onResponderTerminationRequest={() => false}
      // `true`: o dedo é da barra também para o Android, e arrastar nela não vira responder nem voltar (SwipeAction).
      onResponderGrant={(e) => {
        follow(e)
        return true
      }}
      onResponderMove={follow}
      onResponderTerminate={() => setDragging(null)}
      onResponderRelease={(e) => {
        setDragging(null)
        if (total) onSeek(fractionAt(e) * total)
      }}
      style={styles.touch}
    >
      <View style={styles.track} pointerEvents="none">
        <View style={[styles.fill, { width: `${(dragging ?? played) * 100}%` }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  touch: { flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: veil(0.1) },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.textBrand }
})
