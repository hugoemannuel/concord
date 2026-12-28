import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'

/** Sem poder escrever (permissão, pessoa bloqueada, bot), o aviso fica no lugar do campo. */
export function ComposerNotice({ text }: { text: string }) {
  return (
    <View style={styles.container}>
      <View style={styles.box}>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { padding: spacing.sm, backgroundColor: colors.bgPrimary },
  box: { minHeight: MIN_TOUCH, justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  text: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
