import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { usePushToTalkStore } from '../../voice/store/pushToTalkStore'
import { useTalkButtonStore } from '../../voice/store/talkButtonStore'
import { useMicButton } from '../hooks/useMicButton'

const YES = (): boolean => true
const NO = (): boolean => false
const ACTIVATE = [{ name: 'activate' as const }]

const textOf = (off: boolean, open: boolean): string => (off ? 'Microfone mudo: toque para ativar' : open ? 'Microfone aberto' : 'Segure para falar')

/**
 * O botão do "Apertar para falar": o microfone abre enquanto o dedo está nele, mesmo escorregando para fora. Só aparece
 * nesse modo; `compact` é a versão redonda, para a barra da chamada minimizada e a tela cheia.
 */
export function TalkButton({ compact = false }: { compact?: boolean }) {
  const mode = usePushToTalkStore((s) => s.mode)
  if (mode !== 'push') return null
  return <Hold compact={compact} />
}

function Hold({ compact }: { compact: boolean }) {
  const { open, press, release, close } = useTalkButtonStore()
  const mic = useMicButton()
  // Saiu da tela com o dedo no botão: o microfone não fica aberto sem ninguém ver.
  useEffect(() => close, [close])
  const text = textOf(mic.off, open)
  const on = open && !mic.off
  // Pelo leitor de tela não dá para segurar: um toque abre e outro fecha.
  const toggle = (): void => (mic.off ? mic.press() : open ? release() : press())
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ selected: on }}
      accessibilityActions={ACTIVATE}
      onAccessibilityAction={toggle}
      onStartShouldSetResponder={YES}
      onResponderTerminationRequest={NO}
      onResponderGrant={mic.off ? mic.press : press}
      onResponderRelease={release}
      onResponderTerminate={release}
      style={[styles.button, compact ? styles.compact : styles.wide, on && styles.on]}
    >
      <Ionicons name={mic.off ? 'mic-off' : 'mic'} size={20} color={on ? colors.white : colors.textNormal} />
      {compact ? null : <Text style={[styles.text, on && styles.textOn]}>{text}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  button: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.bgAccent },
  wide: { minHeight: 56, marginHorizontal: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.lg },
  compact: { width: MIN_TOUCH, borderRadius: radius.pill },
  on: { backgroundColor: colors.greenStrong },
  text: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600', textAlign: 'center' },
  textOn: { color: colors.white }
})
