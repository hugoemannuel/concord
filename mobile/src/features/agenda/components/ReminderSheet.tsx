import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useReminderActions } from '../hooks/useAgendaActions'
import { MAX_REMIND_DAYS, remindTimes, whenLabel } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'
import { WhenSheet } from './WhenSheet'

/** "Me lembrar": o horário do lembrete da mensagem (ou mudar e apagar o que ela já tem). */
export function ReminderSheet({ messageId, onClose }: { messageId: string; onClose: () => void }) {
  const current = useAgendaStore((s) => s.reminders.find((r) => r.message_id === messageId && !r.fired_at))
  const { busy, remind, remove } = useReminderActions()
  const closeIf = (ok: boolean): void => {
    if (ok) onClose()
  }
  return (
    <WhenSheet
      title="Me lembrar desta mensagem"
      times={remindTimes}
      maxDays={MAX_REMIND_DAYS}
      confirmLabel="Me lembrar"
      busy={busy}
      onPick={(at) => void remind(messageId, at).then(closeIf)}
      onClose={onClose}
    >
      {current ? (
        <View style={styles.current}>
          <Text style={styles.text}>Lembrete marcado para {whenLabel(new Date(current.remind_at), new Date())}.</Text>
          <Button title="Apagar lembrete" variant="secondary" disabled={busy} onPress={() => void remove(current.id).then(closeIf)} />
        </View>
      ) : null}
      <Text style={styles.note}>Só você vê os seus lembretes.</Text>
    </WhenSheet>
  )
}

const styles = StyleSheet.create({
  current: { gap: spacing.sm },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  note: { color: colors.textMuted, fontSize: fontSize.xs }
})
