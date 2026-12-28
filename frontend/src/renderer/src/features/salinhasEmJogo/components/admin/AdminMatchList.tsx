import type { AdminMatchRow } from '../../api/adminSalinhas'
import {
  formatMatchDate,
  matchKindLabel,
  matchServersText,
  matchSlotSummary,
  matchStatusLabel
} from '../../lib/adminSalinhas'
import { Markers } from '../../../admin/components/Markers'

export function matchRowId(id: string): string {
  return `admin-salinha-${id}`
}

/** Lista de partidas do Salinhas em Jogo no painel do time. */
export function AdminMatchList({
  matches,
  selected,
  onOpen
}: {
  matches: AdminMatchRow[]
  selected: string | null
  onOpen: (id: string) => void
}): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-1">
      {matches.map((m) => (
        <li key={m.id}>
          <button
            id={matchRowId(m.id)}
            type="button"
            onClick={() => onOpen(m.id)}
            aria-current={m.id === selected || undefined}
            className={`focus-ring flex min-h-14 w-full cursor-pointer flex-col gap-1 rounded-lg p-2.5 text-left transition-colors hover:bg-fg/5 ${
              m.id === selected ? 'bg-fg/10' : ''
            }`}
          >
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="truncate text-ds-sm font-medium text-strong">{m.game}</span>
              <span className="shrink-0 text-ds-xs text-muted">{formatMatchDate(m.starts_at)}</span>
            </div>
            <span className="truncate text-ds-xs text-muted">
              {[matchServersText(m), `@${m.creator.username}`, matchSlotSummary(m)].join(' · ')}
            </span>
            {m.note && <span className="truncate text-ds-xs text-normal">{m.note}</span>}
            <Markers items={[matchKindLabel(m.kind), matchStatusLabel(m.status)]} />
          </button>
        </li>
      ))}
    </ul>
  )
}
