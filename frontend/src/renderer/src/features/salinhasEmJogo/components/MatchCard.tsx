import { Link } from 'react-router-dom'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { freeLabel, freeSeats, matchPath, seatsOf, type Viewer } from '../lib/matches'
import MatchAction from './MatchAction'
import MatchMeta from './MatchMeta'
import SeatDots from './SeatDots'

/** Cartão de vagas: completar o time de outro servidor. */
function MatchCard({ match, viewer, actions }: { match: MatchView; viewer: Viewer; actions: MatchActions }): React.JSX.Element {
  return (
    <article className="flex h-full flex-col gap-3.5 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex items-center gap-3">
        <ServerIcon name={match.server.name} iconUrl={match.server.icon_url} size="lg" shape="xl" />
        <div className="min-w-0 flex-1">
          <Link to={matchPath(match.id)} className="focus-ring block truncate rounded text-ds-md font-bold text-strong hover:underline">
            {match.game}
          </Link>
          <p className="truncate text-ds-xs text-muted">por {match.server.name}</p>
        </div>
      </div>
      <MatchMeta startsAt={match.starts_at} extra={freeLabel(freeSeats(match))} />
      <SeatDots seats={seatsOf(match, 'a')} />
      {match.note && <p className="break-words text-ds-sm text-secondary">{match.note}</p>}
      <div className="mt-auto flex flex-col">
        <MatchAction match={match} viewer={viewer} actions={actions} />
      </div>
    </article>
  )
}

export default MatchCard
