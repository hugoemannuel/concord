import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { useReminderActions } from '../hooks/useAgendaActions'
import { MAX_REMIND_DAYS, remindTimes, whenLabel } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'
import { useReminderDialogStore } from '../store/reminderDialogStore'
import WhenPicker from './WhenPicker'

function Dialog({ messageId, onClose }: { messageId: string; onClose: () => void }): React.JSX.Element {
  const current = useAgendaStore((s) =>
    s.reminders.find((r) => r.message_id === messageId && !r.fired_at)
  )
  const { busy, remind, remove } = useReminderActions()
  const closeIf = (ok: boolean): void => {
    if (ok) onClose()
  }
  return (
    <Modal open title="Me lembrar desta mensagem" onClose={onClose}>
      {current && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-fg/5 px-3 py-2 text-ds-sm text-normal">
          <span>Lembrete marcado para {whenLabel(new Date(current.remind_at), new Date())}.</span>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void remove(current.id).then(closeIf)}
          >
            Apagar lembrete
          </Button>
        </div>
      )}
      <WhenPicker
        times={remindTimes}
        maxDays={MAX_REMIND_DAYS}
        confirmLabel="Me lembrar"
        busy={busy}
        onPick={(at) => void remind(messageId, at).then(closeIf)}
      />
      <p className="mt-4 text-ds-xs text-muted">Só você vê os seus lembretes.</p>
    </Modal>
  )
}

/** Janela do "Me lembrar" (aberta pelo menu da mensagem). */
export default function ReminderDialog(): React.JSX.Element | null {
  const messageId = useReminderDialogStore((s) => s.messageId)
  const close = useReminderDialogStore((s) => s.close)
  return messageId ? <Dialog key={messageId} messageId={messageId} onClose={close} /> : null
}
