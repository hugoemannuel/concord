import { useHoverActive } from '../../../shared/hooks/useHoverActive'
import { resolveArt } from '../../serverprofile/lib/serverArt'
import { formatXp } from '../lib/ranking'
import { membersText, type ServerPodiumSlot } from '../lib/serverRanking'
import PodiumStep from './PodiumStep'
import { ServerRankArt } from './RankArt'
import ServerIdentity from './ServerIdentity'
import ServerLevelBadge from './ServerLevelBadge'
import ServerName from './ServerName'
import ServerRankIcon from './ServerRankIcon'

// Tamanho do ícone por colocação.
const ICON = { 1: 72, 2: 56, 3: 56 } as const

function ServerPodiumCard({ slot }: { slot: ServerPodiumSlot }): React.JSX.Element {
  const { entry, place } = slot
  const hover = useHoverActive()
  const art = resolveArt(entry.banner)
  return (
    <li {...hover.bind} className="flex min-w-0 flex-1 flex-col items-center justify-end">
      <div className="flex w-full min-w-0 flex-col items-center gap-1 px-1 py-2">
        <ServerIdentity entry={entry} className="flex w-full min-w-0 flex-col items-center gap-1 p-1">
          <ServerRankIcon entry={entry} size={ICON[place]} />
          <ServerName entry={entry} className="w-full min-w-0 text-center text-ds-sm font-semibold" />
        </ServerIdentity>
        <ServerLevelBadge entry={entry} />
        <span className="text-ds-xs text-muted">{formatXp(entry.xp)}</span>
        <span className="text-ds-xs text-muted">{membersText(entry.member_count)}</span>
      </div>
      <PodiumStep place={place} art={art && <ServerRankArt art={art} active={hover.active} step />} />
    </li>
  )
}

export default ServerPodiumCard
