import { useState } from 'react'
import { SearchField } from '../../../shared/ui/SearchField'
import { ChevronDownIcon } from '../../../shared/ui/icons'
import type { GameSuggestionGroup, GameSuggestionsView } from '../api/gameSuggestions'
import { suggestionDate } from '../lib/gameSuggestion'
import {
  barPercent,
  filterGroups,
  groupsOf,
  hiddenSuggesters,
  peopleLabel,
  requestsLabel,
  summaryLabel
} from '../lib/suggestionGroups'

/** Uma linha: o jogo, quantas pessoas pediram (com a barra) e, ao abrir, quem pediu. */
function GroupRow({ group, max }: { group: GameSuggestionGroup; max: number }): React.JSX.Element {
  const requests = requestsLabel(group)
  const hidden = hiddenSuggesters(group)
  return (
    <details className="group border-t border-subtle first:border-t-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 focus-ring-inset [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-ds-sm font-semibold text-strong">{group.game}</span>
            <span className="shrink-0 text-ds-sm font-semibold tabular-nums text-secondary">
              {peopleLabel(group.people)}
            </span>
          </span>
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-fg/10" aria-hidden="true">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${barPercent(group.people, max)}%` }} />
          </span>
          <span className="text-ds-xs text-muted">
            último pedido em <time dateTime={group.last_at}>{suggestionDate(group.last_at)}</time>
            {requests && ` · ${requests}`}
          </span>
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-2 px-4 pb-3 text-ds-xs text-muted">
        {group.spellings.length > 0 && <p>Também escrito como: {group.spellings.join(', ')}</p>}
        <ul className="flex flex-wrap gap-1.5" aria-label="Quem pediu">
          {group.suggesters.map((p) => (
            <li key={p.user_id} className="rounded-md bg-fg/5 px-2 py-1">
              <span className="text-secondary">{p.display_name}</span> @{p.username}
            </li>
          ))}
          {hidden > 0 && <li className="px-1 py-1">e mais {hidden}</li>}
        </ul>
      </div>
    </details>
  )
}

interface ViewProps {
  groups: GameSuggestionGroup[]
  total: number
  query: string
  onQuery(query: string): void
}

/** Lista do time: cada jogo uma vez, do mais pedido ao menos, com busca. */
export function GameSuggestionGroupsView({ groups, total, query, onQuery }: ViewProps): React.JSX.Element {
  if (groups.length === 0) return <p className="text-ds-sm text-muted">Nenhuma sugestão ainda.</p>
  const shown = filterGroups(groups, query)
  const max = groups[0]?.people ?? 0
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-ds-xs text-muted">{summaryLabel(total, groups.length)}</p>
        <div className="sm:w-64">
          <SearchField value={query} onChange={onQuery} placeholder="Buscar jogo" />
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="text-ds-sm text-muted">Nenhum jogo encontrado.</p>
      ) : (
        <ul className="flex flex-col rounded-lg border border-subtle bg-surface">
          {shown.map((g) => (
            <li key={g.game}>
              <GroupRow group={g} max={max} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A lista agrupada com o estado da busca. */
function GameSuggestionGroups({ view }: { view: GameSuggestionsView }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const { groups, total } = groupsOf(view)
  return <GameSuggestionGroupsView groups={groups} total={total} query={query} onQuery={setQuery} />
}

export default GameSuggestionGroups
