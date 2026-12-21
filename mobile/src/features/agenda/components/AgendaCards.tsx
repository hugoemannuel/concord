import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { TextLink } from '../../../shared/ui/TextLink'
import { stripMarkdown } from '../../chat/lib/markdown/stripMarkdown'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { MessageReminder, ScheduledMessage } from '../api/agenda'
import { originTitle, reminderBody } from '../lib/agendaAlerts'
import { failText } from '../lib/agendaText'
import { whenLabel } from '../lib/quickTimes'

interface ReminderCardProps {
  reminder: MessageReminder
  now: Date
  onOpen: () => void
  onMove: () => void
  onRemove: () => void
}

/** Um lembrete: a mensagem (que abre no chat), quando avisa, mudar e apagar. */
export function ReminderCard({ reminder, now, onOpen, onMove, onRemove }: ReminderCardProps) {
  const { message, origin, fired_at: firedAt } = reminder
  const open = reminder.state === 'ok' && message
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Ir para a mensagem' : reminderBody(reminder)} disabled={!open} onPress={onOpen}>
        {open ? <Text style={styles.origin}>{originTitle(Boolean(message.channel_id), origin ?? {}, nicknames)}</Text> : null}
        <Text style={styles.text} numberOfLines={4}>
          {reminderBody(reminder, nicknames)}
        </Text>
      </Pressable>
      <Text style={[styles.status, firedAt ? styles.fired : null]}>
        {firedAt ? `Avisou ${whenLabel(new Date(firedAt), now)}` : `Vai avisar ${whenLabel(new Date(reminder.remind_at), now)}`}
      </Text>
      <View style={styles.actions}>
        <TextLink title={firedAt ? 'Lembrar de novo' : 'Mudar horário'} onPress={onMove} />
        <IconButton icon="trash-outline" label="Apagar lembrete" danger onPress={onRemove} />
      </View>
    </View>
  )
}

function statusText(item: ScheduledMessage, now: Date): string {
  if (item.status === 'failed') return `Não foi enviada. ${failText(item.fail_reason)}`
  return item.status === 'sending' ? 'Saindo agora…' : `Vai sair ${whenLabel(new Date(item.send_at), now)}`
}

interface ScheduledCardProps {
  item: ScheduledMessage
  now: Date
  busy: boolean
  onReschedule: () => void
  onSendNow: () => void
  onEdit: () => void
  onCopy: () => void
  onRemove: () => void
}

/** Uma mensagem agendada: para onde vai, o texto, quando sai (ou por que não saiu) e as ações. */
export function ScheduledCard({ item, now, busy, onReschedule, onSendNow, onEdit, onCopy, onRemove }: ScheduledCardProps) {
  const failed = item.status === 'failed'
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const locked = busy || item.status === 'sending'
  return (
    <View style={styles.card}>
      <Text style={styles.origin}>{item.origin ? originTitle(Boolean(item.channel_id), item.origin, nicknames) : 'Conversa indisponível'}</Text>
      <Text style={styles.text} numberOfLines={4}>
        {stripMarkdown(item.content)}
      </Text>
      <Text style={[styles.status, failed ? styles.failed : null]}>{statusText(item, now)}</Text>
      {locked ? null : (
        <View style={styles.actions}>
          <TextLink title={failed ? 'Reagendar' : 'Mudar horário'} onPress={onReschedule} />
          <TextLink title="Enviar agora" onPress={onSendNow} />
          {failed ? <IconButton icon="copy-outline" label="Copiar texto" onPress={onCopy} /> : null}
          <IconButton icon="pencil-outline" label="Editar texto" onPress={onEdit} />
          <IconButton icon="trash-outline" label="Apagar mensagem agendada" danger onPress={onRemove} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  origin: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  status: { color: colors.textMuted, fontSize: fontSize.xs },
  fired: { color: colors.textWarning },
  failed: { color: colors.textDanger },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.md }
})
