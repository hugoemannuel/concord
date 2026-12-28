import Button from '../../../../shared/ui/Button'
import Modal from '../../../../shared/ui/Modal'
import { xpEventName } from '../../lib/xpEvents'
import type { AdminXpEvent } from '../../lib/xpEventsAdmin'

function cancelBody(ev: AdminXpEvent): string {
  if (ev.status === 'active') {
    return 'O multiplicador volta ao normal na hora para quem está em chamada.'
  }
  return ev.manual
    ? 'O evento sai da agenda e do banner de próximo evento.'
    : 'Este evento será cancelado e o sistema sorteará automaticamente outro no lugar.'
}

export function XpEventCancelModal({
  event,
  saving,
  onConfirm,
  onClose
}: {
  event: AdminXpEvent | null
  saving: boolean
  onConfirm: (ev: AdminXpEvent) => void
  onClose: () => void
}): React.JSX.Element {
  const isActive = event?.status === 'active'
  return (
    <Modal
      open={event !== null}
      title={isActive ? 'Encerrar evento agora?' : 'Cancelar evento agendado?'}
      onClose={saving ? undefined : onClose}
    >
      {event && (
        <div className="flex flex-col gap-4">
          <p className="text-ds-sm font-medium text-strong">{xpEventName(event)}</p>
          <p className="text-ds-sm text-normal">{cancelBody(event)}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={saving}
              onClick={() => onConfirm(event)}
            >
              {isActive ? 'Encerrar agora' : 'Cancelar evento'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
