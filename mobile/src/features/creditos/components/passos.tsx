import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'

/** O erro de um passo, embaixo dos botões. */
export function StepError({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <Text accessibilityRole="alert" style={passo.error}>
      {text}
    </Text>
  )
}

/** Esperando o servidor confirmar: o indicador e o que vai acontecer. */
export function Waiting({ text }: { text: string }) {
  return (
    <View style={passo.waiting}>
      <ActivityIndicator color={colors.textMuted} />
      <Text style={passo.waitingText}>{text}</Text>
    </View>
  )
}

/** Fim de um fluxo: a frase e o Fechar. */
export function StepDone({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <View style={passo.step}>
      <Text accessibilityLiveRegion="polite" style={passo.strong}>
        {text}
      </Text>
      <Button title="Fechar" onPress={onClose} />
    </View>
  )
}

export const passo = StyleSheet.create({
  step: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grow: { flexGrow: 1, flexBasis: 120 },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  strong: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  bold: { color: colors.textStrong, fontWeight: '700' },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  code: { borderRadius: radius.md, backgroundColor: colors.bgInput, padding: spacing.md, color: colors.textNormal, fontSize: fontSize.xs, fontFamily: 'monospace' },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  waitingText: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm }
})
