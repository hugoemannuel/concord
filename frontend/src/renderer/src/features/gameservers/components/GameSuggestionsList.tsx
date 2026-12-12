import type { GameSuggestion } from '../api/gameSuggestions'
import { suggestionDate } from '../lib/gameSuggestion'

/** Lista do time tech: o jogo, quem sugeriu e quando, do mais novo ao mais antigo. */
function GameSuggestionsList({ list }: { list: GameSuggestion[] }): React.JSX.Element {
  if (list.length === 0) return <p className="text-ds-sm text-muted">Nenhuma sugestão ainda.</p>
  return (
    <ul className="flex flex-col rounded-lg border border-subtle bg-surface">
      {list.map((s) => (
        <li
          key={s.id}
          className="flex flex-col gap-1 border-t border-subtle px-4 py-3 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
          <span className="min-w-0 break-words text-ds-sm font-semibold text-strong">{s.game}</span>
          <span className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-2 text-ds-xs text-muted">
            <span className="text-secondary">{s.display_name}</span>
            <span>@{s.username}</span>
            <time dateTime={s.created_at}>{suggestionDate(s.created_at)}</time>
          </span>
        </li>
      ))}
    </ul>
  )
}

export default GameSuggestionsList
