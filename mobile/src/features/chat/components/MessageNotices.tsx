import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { dayLabelText } from '../lib/dayLabel'

/** O separador que abre um dia novo na conversa. */
export function DayDivider({ day }: { day: string }) {
  return (
    <View style={styles.day}>
      <View style={styles.line} />
      <Text style={styles.dayText}>{dayLabelText(day)}</Text>
      <View style={styles.line} />
    </View>
  )
}

/** Mensagem de quem você bloqueou: escondida até tocar em "Mostrar" (como no desktop). */
export function BlockedMessageNotice({ onReveal }: { onReveal: () => void }) {
  return (
    <View style={styles.blocked}>
      <Text style={styles.blockedText}>1 mensagem bloqueada —</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Mostrar mensagem bloqueada" onPress={onReveal} style={styles.reveal}>
        <Text style={styles.revealText}>Mostrar</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginTop: spacing.lg },
  line: { flex: 1, height: 1, backgroundColor: colors.borderSubtle },
  dayText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  blocked: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  blockedText: { color: colors.textFaint, fontSize: fontSize.sm },
  reveal: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm },
  revealText: { color: colors.textLink, fontSize: fontSize.sm }
})
