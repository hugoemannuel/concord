import { useEffect, useState } from 'react'
import Modal from '../../../shared/ui/Modal'
import { ClockIcon } from '../../../shared/ui/icons'
import { copyText } from '../../../shared/lib/clipboard'
import { showToast } from '../../../shared/store/toastStore'
import { useNow } from '../../../shared/hooks/useNow'
import { seeScheduled, type ScheduledMessage } from '../api/agenda'
import { useScheduledActions } from '../hooks/useAgendaActions'
import { unseenFailures } from '../lib/alerts'
import { MAX_SCHEDULE_DAYS, scheduleTimes } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'
import EditScheduledModal from './EditScheduledModal'
import PanelStates from './PanelStates'
import ScheduledItem from './ScheduledItem'
import WhenPicker from './WhenPicker'

type Dialog = { kind: 'edit' | 'time'; item: ScheduledMessage }

async function copy(text: string): Promise<void> {
  if (await copyText(text)) showToast.success('Texto copiado.')
  else showToast.error('Não foi possível copiar o texto.')
}

/** As mensagens agendadas. Abrir a lista já conta como ver as que não saíram. */
export default function ScheduledPanel(): React.JSX.Element {
  const items = useAgendaStore((s) => s.scheduled)
  const unseen = unseenFailures(items).length
  const now = new Date(useNow(30_000))
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const actions = useScheduledActions()
  const close = (): void => setDialog(null)
  const closeIf = (ok: boolean): void => {
    if (ok) close()
  }

  useEffect(() => {
    if (unseen === 0) return
    // Recarrega aqui também: o evento se perde se o tempo real ainda não conectou.
    seeScheduled()
      .then(() => useAgendaStore.getState().loadScheduled())
      .catch(() => undefined)
  }, [unseen])

  return (
    <PanelStates
      count={items.length}
      icon={ClockIcon}
      emptyTitle="Nenhuma mensagem agendada"
      emptyText="Escreva no campo de mensagem e toque no relógio para escolher quando enviar."
    >
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <ScheduledItem
              item={item}
              now={now}
              busy={actions.busy}
              actions={{
                onSendNow: () => void actions.sendNow(item.id),
                onReschedule: () => setDialog({ kind: 'time', item }),
                onEdit: () => setDialog({ kind: 'edit', item }),
                onCopy: () => void copy(item.content),
                onRemove: () => void actions.remove(item.id)
              }}
            />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-ds-xs text-muted">
        Só você vê as suas mensagens agendadas. As que não saíram somem depois de 30 dias.
      </p>
      <Modal open={dialog?.kind === 'time'} title="Quando enviar" onClose={close}>
        <WhenPicker
          times={scheduleTimes}
          maxDays={MAX_SCHEDULE_DAYS}
          confirmLabel="Agendar"
          busy={actions.busy}
          onPick={(at) => dialog && void actions.reschedule(dialog.item.id, at).then(closeIf)}
        />
      </Modal>
      {dialog?.kind === 'edit' && (
        <EditScheduledModal
          content={dialog.item.content}
          busy={actions.busy}
          onSave={(text) => void actions.edit(dialog.item.id, text).then(closeIf)}
          onClose={close}
        />
      )}
    </PanelStates>
  )
}
