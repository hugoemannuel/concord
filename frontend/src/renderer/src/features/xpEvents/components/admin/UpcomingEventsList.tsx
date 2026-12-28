import Button from '../../../../shared/ui/Button'
import { PencilIcon, TrashIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { dateTimeLabel } from '../../../admin/lib/format'
import { multiplierLabel, xpEventName } from '../../lib/xpEvents'
import { formatDuration, type AdminXpEvent } from '../../lib/xpEventsAdmin'
import { XP_EVENT_ICONS } from '../xpEventIcons'
import { OriginPill } from './ActiveEventCard'

export function UpcomingEventsList({
  events,
  onEdit,
  onCancel
}: {
  events: AdminXpEvent[]
  onEdit: (ev: AdminXpEvent) => void
  onCancel: (ev: AdminXpEvent) => void
}): React.JSX.Element {
  return (
    <section aria-labelledby="xp-proximos" className="flex flex-col gap-3">
      <SectionHeader as="h2" id="xp-proximos" count={events.length}>
        Próximos agendados
      </SectionHeader>
      {events.length === 0 ? (
        <p className="rounded-lg bg-surface p-4 text-ds-sm text-muted">
          Nenhum evento futuro agendado.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {events.map((ev) => {
            const Icon = XP_EVENT_ICONS[ev.kind]
            return (
              <li
                key={ev.id}
                className="flex flex-col gap-3 rounded-lg bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon size={16} className="shrink-0 text-brand" />
                    <span className="break-words text-ds-sm font-semibold text-strong">
                      {xpEventName(ev)}
                    </span>
                    <OriginPill event={ev} />
                    <span className="text-ds-xs font-semibold text-muted">
                      {multiplierLabel(ev.percent)} XP
                    </span>
                  </div>
                  <p className="text-ds-xs text-muted tabular-nums">
                    {dateTimeLabel(ev.starts_at)} até {dateTimeLabel(ev.ends_at)} (
                    {formatDuration(ev.starts_at, ev.ends_at)})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="md" icon={PencilIcon} onClick={() => onEdit(ev)}>
                    Alterar data
                  </Button>
                  <Button variant="danger" size="md" icon={TrashIcon} onClick={() => onCancel(ev)}>
                    Cancelar
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
