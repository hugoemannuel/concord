import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useMicButton } from '../hooks/useMicButton'
import { usePublishStore } from '../store/publishStore'

interface RoundButtonProps {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  /** Estado ligado de um botão de liga/desliga (mudo, ensurdecido, transmitindo): fica claro e destacado. */
  active?: boolean
  /** Sair da chamada: vermelho cheio. */
  hangup?: boolean
  /** Barra cheia (7 botões): 44 dp para caber em 360 dp. */
  compact?: boolean
  /** Sem permissão agora: apagado, mas o toque ainda diz o motivo. */
  blocked?: boolean
}

/** Botão redondo da barra da chamada (48 dp, acima dos 44 dp de alvo de toque; cabem os 6 em 360 dp). */
function RoundButton({ icon, label, onPress, active = false, hangup = false, compact = false, blocked = false }: RoundButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.button, compact && styles.compact, active && styles.active, hangup && styles.hangup, (pressed || blocked) && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={hangup ? colors.white : active ? colors.bgApp : colors.textNormal} style={hangup ? styles.hangupIcon : undefined} />
    </Pressable>
  )
}

interface CallControlsProps {
  sharing: boolean
  /** Minha câmera ligada. */
  camera?: boolean
  /** Liga ou desliga a câmera; sem ele o botão não aparece. */
  onToggleCamera?: () => void
  /** Troca entre a câmera da frente e a de trás (só com a câmera ligada). */
  onFlipCamera?: () => void
  /** Liga ou desliga a transmissão da minha tela; sem ele o botão não aparece. */
  onToggleShare?: () => void
  onLeave: () => void
  /** Visitante que só ouve: sem o botão do microfone. */
  listenOnly?: boolean
  /** Abre a mesa de sons; sem ele (chamada de DM) o botão não aparece. */
  onOpenSoundboard?: () => void
}

/** Quantos botões a barra vai ter (6 cabem em 360 dp com 48 dp cada). */
function buttonCount({ camera = false, onToggleCamera, onFlipCamera, onToggleShare, onOpenSoundboard }: CallControlsProps): number {
  return 3 + [onToggleCamera, camera && onFlipCamera, onToggleShare, onOpenSoundboard].filter(Boolean).length
}

/** Os botões que dependem da chamada: câmera, trocar câmera, compartilhar tela e mesa de sons. */
function OptionalButtons({ sharing, camera = false, onToggleCamera, onFlipCamera, onToggleShare, onOpenSoundboard, compact }: CallControlsProps & { compact: boolean }) {
  const canStream = usePublishStore((s) => s.canStream)
  return (
    <>
      {onToggleCamera ? <RoundButton compact={compact} icon={camera ? 'videocam' : 'videocam-off'} label={camera ? 'Desligar câmera' : 'Ligar câmera'} active={camera} blocked={!canStream} onPress={onToggleCamera} /> : null}
      {camera && onFlipCamera ? <RoundButton compact={compact} icon="camera-reverse" label="Trocar câmera" onPress={onFlipCamera} /> : null}
      {onToggleShare ? (
        <RoundButton compact={compact} icon={sharing ? 'stop-circle' : 'tv-outline'} label={sharing ? 'Parar de compartilhar a tela' : 'Compartilhar tela'} active={sharing} blocked={!canStream} onPress={onToggleShare} />
      ) : null}
      {onOpenSoundboard ? <RoundButton compact={compact} icon="musical-note" label="Mesa de sons" onPress={onOpenSoundboard} /> : null}
    </>
  )
}

/** Barra de baixo da chamada, como no Discord: microfone, fone, câmera, compartilhar tela, mesa de sons e sair, em botões redondos. */
export function CallControls(props: CallControlsProps) {
  const compact = buttonCount(props) > 6
  const mic = useMicButton()
  const deafened = useVoiceControlsStore((s) => s.deafened)
  const toggleDeafen = useVoiceControlsStore((s) => s.toggleDeafen)
  return (
    <View style={[styles.bar, compact && styles.barCompact]}>
      {props.listenOnly ? null : <RoundButton compact={compact} icon={mic.off ? 'mic-off' : 'mic'} label={mic.label} active={mic.off} blocked={mic.blocked} onPress={mic.press} />}
      <RoundButton compact={compact} icon={deafened ? 'volume-mute' : 'headset'} label={deafened ? 'Desensurdecer' : 'Ensurdecer'} active={deafened} onPress={() => void toggleDeafen()} />
      <OptionalButtons {...props} compact={compact} />
      <RoundButton compact={compact} icon="call" label="Sair da chamada" hangup onPress={props.onLeave} />
    </View>
  )
}

const SIZE = 48
const COMPACT = 44

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginHorizontal: spacing.md, marginBottom: spacing.md, paddingVertical: spacing.md, borderRadius: 32, backgroundColor: colors.bgSurface },
  button: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  compact: { width: COMPACT, height: COMPACT, borderRadius: COMPACT / 2 },
  barCompact: { gap: spacing.xs, marginHorizontal: spacing.sm },
  active: { backgroundColor: colors.textStrong },
  hangup: { backgroundColor: colors.redStrong, borderRadius: radius.pill },
  hangupIcon: { transform: [{ rotate: '135deg' }] },
  pressed: { opacity: 0.75 }
})
