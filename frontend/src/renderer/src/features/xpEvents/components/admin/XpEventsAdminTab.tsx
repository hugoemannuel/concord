import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { PlusIcon, RefreshIcon } from '../../../../shared/ui/icons'
import { LoadError, Loading } from '../../../admin/components/LoadNotice'
import { useXpEventsAdmin } from '../../hooks/useXpEventsAdmin'
import type { AdminXpEvent, XpEventDraft } from '../../lib/xpEventsAdmin'
import { ActiveEventCard, NextHolidayCard } from './ActiveEventCard'
import { UpcomingEventsList } from './UpcomingEventsList'
import { XpEventCancelModal } from './XpEventCancelModal'
import { XpEventFormModal } from './XpEventFormModal'
import { XpEventHistory } from './XpEventHistory'

/** Aba Eventos de XP do painel do time (/admin/eventos-xp). */
export default function XpEventsAdminTab(): React.JSX.Element {
  const admin = useXpEventsAdmin()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AdminXpEvent | null>(null)
  const [cancelling, setCancelling] = useState<AdminXpEvent | null>(null)

  function openCreate(): void {
    admin.clearFormError()
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(ev: AdminXpEvent): void {
    admin.clearFormError()
    setEditing(ev)
    setFormOpen(true)
  }

  async function handleSubmit(draft: XpEventDraft): Promise<void> {
    const ok = editing ? await admin.update(editing.id, draft) : await admin.create(draft)
    if (ok) setFormOpen(false)
  }

  async function handleCancel(ev: AdminXpEvent): Promise<void> {
    const ok = await admin.cancel(ev)
    if (ok) setCancelling(null)
  }

  if (admin.status === 'loading') return <Loading />
  if (admin.status === 'error' || !admin.data) {
    return (
      <LoadError text="Não foi possível carregar os eventos de XP." onRetry={admin.reload} />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" size="md" icon={RefreshIcon} onClick={admin.reload}>
          Atualizar
        </Button>
        <Button variant="primary" size="md" icon={PlusIcon} onClick={openCreate}>
          Novo evento
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ActiveEventCard event={admin.data.active} onCancel={setCancelling} />
        <NextHolidayCard event={admin.data.next_holiday} />
      </div>

      <UpcomingEventsList
        events={admin.data.upcoming}
        onEdit={openEdit}
        onCancel={setCancelling}
      />

      <XpEventHistory events={admin.data.history} />

      <XpEventFormModal
        open={formOpen}
        editing={editing}
        saving={admin.saving}
        serverError={admin.formError}
        onSubmit={(draft) => void handleSubmit(draft)}
        onClose={() => setFormOpen(false)}
      />

      <XpEventCancelModal
        event={cancelling}
        saving={admin.saving}
        onConfirm={(ev) => void handleCancel(ev)}
        onClose={() => setCancelling(null)}
      />
    </div>
  )
}
