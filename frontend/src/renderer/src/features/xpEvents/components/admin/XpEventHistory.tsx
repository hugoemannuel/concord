import SectionHeader from '../../../../shared/ui/SectionHeader'
import { dateTimeLabel } from '../../../admin/lib/format'
import { xpEventName } from '../../lib/xpEvents'
import {
  eventOriginLabel,
  formatDuration,
  historyStatusLabel,
  type AdminXpEvent
} from '../../lib/xpEventsAdmin'

function StatusPill({ event }: { event: AdminXpEvent }): React.JSX.Element {
  const tone =
    event.status === 'cancelled' ? 'bg-danger/15 text-danger' : 'bg-fg/10 text-muted'
  return (
    <span className={`rounded-full px-2 py-0.5 text-ds-xs font-medium ${tone}`}>
      {historyStatusLabel(event)}
    </span>
  )
}

/** Histórico recente: cartões no celular, tabela em tela larga (padrão AuditList). */
export function XpEventHistory({ events }: { events: AdminXpEvent[] }): React.JSX.Element {
  return (
    <section aria-labelledby="xp-historico" className="flex flex-col gap-3">
      <SectionHeader as="h2" id="xp-historico" count={events.length}>
        Histórico recente
      </SectionHeader>
      {events.length === 0 ? (
        <p className="rounded-lg bg-surface p-4 text-ds-sm text-muted">
          Nenhum evento no histórico.
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-2 lg:hidden">
            {events.map((ev) => (
              <li key={ev.id} className="flex flex-col gap-1.5 rounded-lg bg-surface p-3 text-ds-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-strong">{xpEventName(ev)}</span>
                  <StatusPill event={ev} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-ds-xs text-muted tabular-nums">
                  <span>{dateTimeLabel(ev.starts_at)}</span>
                  <span>{eventOriginLabel(ev)}</span>
                  <span>{formatDuration(ev.starts_at, ev.ends_at)}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg bg-surface lg:block">
            <table className="w-full text-left text-ds-sm">
              <thead className="text-muted">
                <tr>
                  {['Início', 'Evento', 'Origem', 'Duração', 'Situação'].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id} className="border-t border-subtle text-normal">
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {dateTimeLabel(ev.starts_at)}
                    </td>
                    <td className="px-3 py-2 font-medium text-strong">{xpEventName(ev)}</td>
                    <td className="px-3 py-2 text-muted">{eventOriginLabel(ev)}</td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {formatDuration(ev.starts_at, ev.ends_at)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusPill event={ev} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
