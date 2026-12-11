import { formatXp, positionLabel } from '../lib/ranking'
import { membersText, type ServerPodiumSlot } from '../lib/serverRanking'
import ServerIdentity from './ServerIdentity'
import ServerLevelBadge from './ServerLevelBadge'
import ServerName from './ServerName'
import ServerRankIcon from './ServerRankIcon'

// Por colocação: tamanho do ícone, altura do degrau e cor do destaque.
const PLACE = {
  1: { icon: 72, step: 'h-24', text: 'text-warning' },
  2: { icon: 56, step: 'h-16', text: 'text-secondary' },
  3: { icon: 56, step: 'h-12', text: 'text-warning/70' }
} as const

function ServerPodiumCard({ slot }: { slot: ServerPodiumSlot }): React.JSX.Element {
  const { entry, place } = slot
  const look = PLACE[place]
  return (
    <li className="flex min-w-0 flex-1 flex-col items-center justify-end">
      <div className="flex w-full min-w-0 flex-col items-center gap-1 px-1 py-2">
        <ServerIdentity entry={entry} className="flex w-full min-w-0 flex-col items-center gap-1 p-1">
          <ServerRankIcon entry={entry} size={look.icon} />
          <ServerName entry={entry} className="w-full min-w-0 text-center text-ds-sm font-semibold" />
        </ServerIdentity>
        <ServerLevelBadge entry={entry} />
        <span className="text-ds-xs text-muted">{formatXp(entry.xp)}</span>
        <span className="text-ds-xs text-muted">{membersText(entry.member_count)}</span>
      </div>
      <div
        className={`flex w-full items-center justify-center rounded-t-lg bg-fg/5 text-ds-xl font-bold ${look.step} ${look.text}`}
        aria-label={`${place}º lugar`}
      >
        {positionLabel(place)}
      </div>
    </li>
  )
}

export default ServerPodiumCard
