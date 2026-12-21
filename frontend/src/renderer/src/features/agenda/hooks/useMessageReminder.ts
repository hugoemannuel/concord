import { useAgendaStore } from '../store/agendaStore'
import { useReminderDialogStore } from '../store/reminderDialogStore'

/** Se a mensagem tem lembrete marcado e o que o item do menu abre. */
export function useMessageReminder(messageId: string): { hasReminder: boolean; open: () => void } {
  const hasReminder = useAgendaStore((s) =>
    s.reminders.some((r) => r.message_id === messageId && !r.fired_at)
  )
  return { hasReminder, open: () => useReminderDialogStore.getState().open(messageId) }
}
