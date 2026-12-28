import Button from '../../../../shared/ui/Button'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { dateTimeLabel } from '../../../admin/lib/format'
import { multiplierLabel, xpEventName } from '../../lib/xpEvents'
import { eventOriginLabel, formatDuration, type AdminXpEvent } from '../../lib/xpEventsAdmin'
import { XP_EVENT_ICONS } from '../xpEventIcons'

export function OriginPill({ event }: { event: AdminXpEvent }): React.JSX.Element {
  const tone =
    event.kind === 'feriado'
      ? 'bg-warning/15 text-warning'
      : event.manual
        ? 'bg-brand/15 text-brand'
        : 'bg-fg/10 text-normal'
  return (
    <span className={`rounded-full px-2 py-0.5 text-ds-xs font-medium ${tone}`}>
      {eventOriginLabel(event)}
    </span>
  )
}

export function ActiveEventCard({
  event,
  onCancel
}: {
  event: AdminXpEvent | null
  onCancel: (ev: AdminXpEvent) => void
}): React.JSX.Element {
  const Icon = event ? XP_EVENT_ICONS[event.kind] : null
  return (
    <section aria-labelledby="xp-ativo" className="flex flex-col gap-3">
      <SectionHeader as="h2" id="xp-ativo">
        Ativo agora
      </SectionHeader>
      <div className="flex min-h-28 flex-col justify-between gap-3 rounded-lg bg-surface p-4">
        {!event || !Icon ? (
          <p className="text-ds-sm text-muted">Nenhum evento de XP ativo agora.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Icon size={20} className="shrink-0 text-brand" />
                <span className="break-words text-ds-md font-semibold text-strong">
                  {xpEventName(event)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <OriginPill event={event} />
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-ds-xs font-semibold text-success">
                  {multiplierLabel(event.percent)} XP
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-ds-xs text-muted tabular-nums">
                {dateTimeLabel(event.starts_at)} até {dateTimeLabel(event.ends_at)} (
                {formatDuration(event.starts_at, event.ends_at)})
              </p>
              {event.kind !== 'feriado' && (
                <Button variant="danger" size="md" onClick={() => onCancel(event)}>
                  Encerrar agora
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export function NextHolidayCard({
  event
}: {
  event: AdminXpEvent | null
}): React.JSX.Element {
  const Icon = event ? XP_EVENT_ICONS[event.kind] : null
  return (
    <section aria-labelledby="xp-feriado" className="flex flex-col gap-3">
      <SectionHeader as="h2" id="xp-feriado">
        Próximo feriado
      </SectionHeader>
      <div className="flex min-h-28 flex-col justify-between gap-3 rounded-lg bg-surface p-4">
        {!event || !Icon ? (
          <p className="text-ds-sm text-muted">Nenhum evento futuro agendado.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Icon size={20} className="shrink-0 text-warning" />
                <span className="break-words text-ds-md font-semibold text-strong">
                  {xpEventName(event)}
                </span>
              </div>
              <OriginPill event={event} />
            </div>
            <p className="text-ds-xs text-muted tabular-nums">
              {dateTimeLabel(event.starts_at)} até {dateTimeLabel(event.ends_at)} (
              {formatDuration(event.starts_at, event.ends_at)})
            </p>
          </>
        )}
      </div>
    </section>
  )
}
