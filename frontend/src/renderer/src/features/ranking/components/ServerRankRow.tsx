import { useHoverActive } from '../../../shared/hooks/useHoverActive'
import { resolveArt } from '../../serverprofile/lib/serverArt'
import type { ServerRankingEntry } from '../api/serverRanking'
import { mineRowClass, positionLabel } from '../lib/ranking'
import { membersText } from '../lib/serverRanking'
import { RowXp, ServerRankArt } from './RankArt'
import ServerIdentity from './ServerIdentity'
import ServerLevelBadge from './ServerLevelBadge'
import ServerName from './ServerName'
import ServerRankIcon from './ServerRankIcon'

/** Uma linha do rank de servidores (4º em diante); os meus ficam destacados. */
function ServerRankRow({ entry }: { entry: ServerRankingEntry }): React.JSX.Element {
  const hover = useHoverActive()
  const art = resolveArt(entry.banner)
  return (
    <li
      {...hover.bind}
      className={`relative isolate flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 ${mineRowClass(entry.is_member)}`}
    >
      <ServerRankArt art={art} active={hover.active} />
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
      <RowXp xp={entry.xp} onArt={art !== null} />
      <ServerLevelBadge entry={entry} />
    </li>
  )
}

export default ServerRankRow
