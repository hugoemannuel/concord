import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { BadgeIcon } from '../../levels/components/BadgeIcon'

/** Último passo: o Pix caiu. */
export function ApoioPaidStep({ position, onClose }: { position: number; onClose(): void }) {
  const text = position > 0 ? `Recebido, obrigado! Você está em ${position}º.` : 'Recebido, obrigado!'
  return (
    <View style={styles.step}>
      <BadgeIcon category="coracao" tier={1} size={96} rarity="mitico" />
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
        {text}
      </Text>
      <View style={styles.button}>
        <Button title="Fechar" onPress={onClose} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  step: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.lg },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  button: { alignSelf: 'stretch' }
})
