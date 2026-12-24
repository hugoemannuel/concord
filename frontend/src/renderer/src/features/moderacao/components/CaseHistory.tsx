import type { CaseEvent } from '../api/moderacao'
import { historyLine } from '../lib/history'

const when = (iso: string): string =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function HistoryRow({ event }: { event: CaseEvent }): React.JSX.Element {
  const line = historyLine(event)
  return (
    <li className="flex min-w-0 flex-col gap-1 border-l-2 border-normal pl-3">
      <p className="break-words text-ds-sm text-normal">
        {line.text} <span className="text-ds-xs text-muted">{when(event.created_at)}</span>
      </p>
      {line.quote && (
        <blockquote className="whitespace-pre-wrap break-words rounded-md bg-fg/5 px-3 py-2 text-ds-sm text-strong">
          {line.quote}
        </blockquote>
      )}
      {line.extra?.map((text) => (
        <p key={text} className="break-words text-ds-xs text-muted">
          {text}
        </p>
      ))}
    </li>
  )
}

/** O que o time e a pessoa já fizeram nesta denúncia. */
function CaseHistory({ events }: { events: CaseEvent[] }): React.JSX.Element | null {
  if (events.length === 0) return null
  return (
    <section aria-label="Histórico" className="flex flex-col gap-3">
      <h3 className="text-ds-sm font-semibold text-strong">Histórico</h3>
      <ol className="flex flex-col gap-3">
        {events.map((e) => (
          <HistoryRow key={e.id} event={e} />
        ))}
      </ol>
    </section>
  )
}

export default CaseHistory
