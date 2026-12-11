import type { ServerRankingEntry } from '../api/serverRanking'
import { formatXp, positionLabel } from '../lib/ranking'
import { membersText } from '../lib/serverRanking'
import ServerIdentity from './ServerIdentity'
import ServerLevelBadge from './ServerLevelBadge'
import ServerName from './ServerName'
import ServerRankIcon from './ServerRankIcon'

/** Uma linha do rank de servidores (4º em diante); os meus ficam destacados. */
function ServerRankRow({ entry }: { entry: ServerRankingEntry }): React.JSX.Element {
  return (
    <li
      className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 ${entry.is_member ? 'bg-brand/10' : ''}`}
    >
      <span className="w-10 shrink-0 text-right text-ds-sm font-bold tabular-nums text-muted">
        {positionLabel(entry.position)}
      </span>
      <ServerIdentity entry={entry} className="flex min-w-0 flex-1 items-center gap-3 p-1">
        <ServerRankIcon entry={entry} size={36} />
        <span className="flex min-w-0 flex-1 flex-col">
          <ServerName entry={entry} className="text-ds-sm font-semibold" />
          <span className="text-ds-xs text-muted">{membersText(entry.member_count)}</span>
        </span>
      </ServerIdentity>
      <span className="hidden shrink-0 text-ds-xs text-muted sm:inline">{formatXp(entry.xp)}</span>
      <ServerLevelBadge entry={entry} />
    </li>
  )
}

export default ServerRankRow
