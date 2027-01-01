import { useState } from 'react'
import { StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native'
import { colors, darkColors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { SideClaim } from '../../../shared/ui/SideClaim'
import { clampVolume, stepVolume, volumePercent } from '../lib/userVolume'

interface VolumeSliderProps {
  /** Nome para o leitor de tela ("Volume de Ana"). */
  label: string
  /** 0 a `max` (1 = 100%). */
  value: number
  max?: number
  /** Silenciado: a barra apaga e mostra 0%, sem perder o volume escolhido. */
  muted?: boolean
  /** Por cima de vídeo: não segue o tema claro. */
  onMedia?: boolean
  onChange: (volume: number) => void
}

const ACTIONS = [{ name: 'increment' }, { name: 'decrement' }]
const YES = (): boolean => true
const NO = (): boolean => false

/** Controle de volume de arrastar (ou tocar no ponto), de 5 em 5%; pelo leitor de tela, de 10 em 10%. */
export function VolumeSlider({ label, value, max = 1, muted = false, onMedia = false, onChange }: VolumeSliderProps) {
  const [width, setWidth] = useState(0)
  const shown = muted ? 0 : value
  const at = `${(shown / max) * 100}%` as const
  const drag = ({ nativeEvent }: GestureResponderEvent): void => {
    const next = width > 0 ? clampVolume(Math.round((nativeEvent.locationX / width) * max * 20) / 20, max) : value
    if (next !== value || muted) onChange(next)
  }
  const onAction = ({ nativeEvent }: AccessibilityActionEvent): void => onChange(stepVolume(value, nativeEvent.actionName === 'increment' ? 1 : -1, max))
  return (
    <View style={styles.row}>
      <SideClaim>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: volumePercent(shown) }}
          accessibilityActions={ACTIONS}
          onAccessibilityAction={onAction}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={YES}
          onMoveShouldSetResponder={YES}
          // A folha rola: sem isto, arrastar um pouco torto soltaria o controle no meio.
          onResponderTerminationRequest={NO}
          // `true`: o dedo é dela também para o Android, e aumentar o volume não vira voltar (ScreenShell).
          onResponderGrant={(e) => {
            drag(e)
            return true
          }}
          onResponderMove={drag}
          style={styles.touch}
        >
          <View pointerEvents="none" style={styles.track}>
            <View style={[styles.fill, { width: at }]} />
          </View>
          <View pointerEvents="none" style={[styles.thumb, { left: at }]} />
        </View>
      </SideClaim>
      <Text style={[styles.percent, onMedia && { color: darkColors.textNormal }]}>{volumePercent(shown)}</Text>
    </View>
  )
}

const THUMB = 20

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: THUMB / 2 },
  touch: { flex: 1, height: MIN_TOUCH, justifyContent: 'center' },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.bgAccent, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brand },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, marginLeft: -THUMB / 2, borderRadius: radius.pill, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.brand },
  percent: { minWidth: 48, textAlign: 'right', color: colors.textNormal, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] }
})
