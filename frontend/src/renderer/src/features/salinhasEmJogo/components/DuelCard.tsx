import { Link } from 'react-router-dom'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { filledCount, matchPath, type Viewer } from '../lib/matches'
import DuelSides from './DuelSides'
import MatchAction from './MatchAction'
import MatchMeta from './MatchMeta'

/** Cartão de duelo: servidor contra servidor. */
function DuelCard({ match, viewer, actions }: { match: MatchView; viewer: Viewer; actions: MatchActions }): React.JSX.Element {
  return (
    <article className="flex h-full flex-col gap-4 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={matchPath(match.id)} className="focus-ring min-w-0 truncate rounded text-ds-md font-bold text-strong hover:underline">
          {match.game}
        </Link>
        <span className="shrink-0 rounded-md bg-fg/10 px-2 py-1 text-ds-xs font-semibold text-secondary">
          {match.team_size} contra {match.team_size}
        </span>
      </div>
      <DuelSides a={match.server} b={match.challenger} />
      <MatchMeta startsAt={match.starts_at} extra={`${filledCount(match)} de ${match.team_size * 2} confirmados`} />
      {match.note && <p className="break-words text-ds-sm text-secondary">{match.note}</p>}
      <div className="mt-auto flex flex-col">
        <MatchAction match={match} viewer={viewer} actions={actions} />
      </div>
    </article>
  )
}

export default DuelCard
