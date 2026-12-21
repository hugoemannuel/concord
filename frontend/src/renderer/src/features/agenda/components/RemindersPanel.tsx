import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../../shared/ui/Modal'
import { ClockIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import { seeReminders, type MessageReminder } from '../api/agenda'
import { useReminderActions } from '../hooks/useAgendaActions'
import { reminderPath, unseenReminders } from '../lib/alerts'
import { MAX_REMIND_DAYS, remindTimes } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'
import PanelStates from './PanelStates'
import ReminderItem from './ReminderItem'
import WhenPicker from './WhenPicker'

/** A lista dos lembretes. Abrir a lista já conta como ver os avisos. */
export default function RemindersPanel(): React.JSX.Element {
  const navigate = useNavigate()
  const reminders = useAgendaStore((s) => s.reminders)
  const unseen = unseenReminders(reminders).length
  const now = new Date(useNow(30_000))
  const [moving, setMoving] = useState<MessageReminder | null>(null)
  const { busy, move, remove } = useReminderActions()

  useEffect(() => {
    if (unseen === 0) return
    // Recarrega aqui também: o evento se perde se o tempo real ainda não conectou.
    seeReminders()
      .then(() => useAgendaStore.getState().loadReminders())
      .catch(() => undefined)
  }, [unseen])

  const pick = async (reminder: MessageReminder, at: Date): Promise<void> => {
    if (await move(reminder.id, at)) setMoving(null)
  }

  return (
    <PanelStates
      count={reminders.length}
      icon={ClockIcon}
      emptyTitle="Nenhum lembrete marcado"
      emptyText="No menu de uma mensagem, escolha Me lembrar para a Salinha te avisar dela mais tarde."
    >
      <ul className="flex flex-col gap-2">
        {reminders.map((r) => (
          <li key={r.id}>
            <ReminderItem
              reminder={r}
              now={now}
              onOpen={() => void navigate(reminderPath(r.id))}
              onMove={() => setMoving(r)}
              onRemove={() => void remove(r.id)}
            />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-ds-xs text-muted">
        Só você vê os seus lembretes. Os que já avisaram somem depois de 30 dias.
      </p>
      <Modal open={moving !== null} title="Mudar lembrete" onClose={() => setMoving(null)}>
        <WhenPicker
          times={remindTimes}
          maxDays={MAX_REMIND_DAYS}
          confirmLabel="Me lembrar"
          busy={busy}
          onPick={(at) => moving && void pick(moving, at)}
        />
      </Modal>
    </PanelStates>
  )
}
