import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import type { Message } from '../../chat/api/messages'

/** Aviso do modo temporário na conversa ("Fulano ativou..."): linha centralizada, no estilo do separador de dia. */
export function DisappearingNotice({ message }: { message: Pick<Message, 'content'> }) {
  return (
    <View accessible accessibilityLabel={message.content} style={styles.row}>
      <View style={styles.line} />
      <View style={styles.center}>
        <Ionicons name="time-outline" size={16} color={colors.textMuted} />
        <Text style={styles.text}>{message.content}</Text>
      </View>
      <View style={styles.line} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.sm, marginVertical: spacing.sm },
  line: { flex: 1, minWidth: 12, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  center: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { flexShrink: 1, textAlign: 'center', color: colors.textMuted, fontSize: fontSize.xs }
})
