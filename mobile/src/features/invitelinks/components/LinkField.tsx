import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'

/** Um link pronto para copiar, inteiro na tela (o nome fica no fim) e o botão. */
export function LinkField({ label, link }: { label: string; link: string }) {
  return (
    <View style={styles.row}>
      <Text selectable accessibilityLabel={`${label}: ${link}`} style={styles.link}>
        {link}
      </Text>
      <Button title="Copiar" label={`Copiar ${label}`} variant="secondary" onPress={() => void copyText(link)} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { flex: 1, minWidth: 0, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textStrong, fontFamily: 'monospace', fontSize: fontSize.sm }
})
