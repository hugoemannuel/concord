import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { PinToFoot } from '../../../shared/ui/PinnedFoot'

/** Presa no pé da tela enquanto o tema escolhido não é o que está em uso: escolher só marca, trocar reinicia o app. */
export function ApplyThemeBar({ inCall, onApply }: { inCall: boolean; onApply: () => void }) {
  return (
    <PinToFoot>
      <View accessibilityLiveRegion="polite" style={styles.bar}>
        <Text style={styles.text}>{inCall ? 'Saia da chamada para trocar o tema: o app precisa reiniciar.' : 'O app reinicia para trocar o tema.'}</Text>
        <Button title="Aplicar tema" variant="contrast" disabled={inCall} onPress={onApply} />
      </View>
    </PinToFoot>
  )
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderNormal,
    backgroundColor: colors.bgSecondary
  },
  text: { color: colors.textSecondary, fontSize: fontSize.sm }
})
