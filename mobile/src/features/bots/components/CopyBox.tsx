import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'

interface CopyBoxProps {
  /** Nome para o leitor de tela. */
  label: string
  value: string
  /** O que aparece, quando não é o texto inteiro (um segredo). */
  shown?: string
  copyLabel: string
}

/** Um texto pronto para copiar: link, token, endereço. */
export function CopyBox({ label, value, shown = value, copyLabel }: CopyBoxProps) {
  return (
    <View style={styles.box}>
      <Text accessibilityLabel={label} style={styles.value}>
        {shown}
      </Text>
      <Button title={copyLabel} variant="secondary" onPress={() => void copyText(value, 'Copiado.')} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  value: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput, color: colors.textNormal, fontFamily: 'monospace', fontSize: fontSize.xs }
})
