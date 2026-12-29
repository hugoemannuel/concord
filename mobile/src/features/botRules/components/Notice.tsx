import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'

interface NoticeProps {
  text: string
  /** O botão que resolve. */
  action?: { title: string; busy?: boolean; onPress: () => void }
}

/** Um aviso amarelo, com o botão que resolve quando há um. */
export function Notice({ text, action }: NoticeProps) {
  return (
    <View style={styles.box}>
      <View style={styles.line}>
        <Ionicons name="alert-circle-outline" size={18} color={colors.textWarning} />
        <Text style={styles.text}>{text}</Text>
      </View>
      {action ? <Button title={action.title} variant="secondary" loading={action.busy} onPress={action.onPress} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(240,178,50,0.12)' },
  line: { flexDirection: 'row', gap: spacing.sm },
  text: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm }
})
