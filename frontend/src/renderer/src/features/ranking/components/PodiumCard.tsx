import { useHoverActive } from '../../../shared/hooks/useHoverActive'
import { useRankPlate } from '../hooks/useRankPlate'
import { formatXp, type PodiumSlot } from '../lib/ranking'
import LevelChip from './LevelChip'
import { PersonAvatar, PersonName, PersonTarget } from './PersonIdentity'
import PodiumStep from './PodiumStep'
import { PersonArt } from './RankArt'

// Por colocação: tamanho do avatar e cor do anel.
const PLACE = {
  1: { avatar: 72, ring: 'ring-warning' },
  2: { avatar: 56, ring: 'ring-fg/50' },
  3: { avatar: 56, ring: 'ring-warning/60' }
} as const

function PodiumCard({ slot }: { slot: PodiumSlot }): React.JSX.Element {
  const { entry, place } = slot
  const look = PLACE[place]
  const hover = useHoverActive()
  const plate = useRankPlate(entry)
  return (
    <li {...hover.bind} className="flex min-w-0 flex-1 flex-col items-center justify-end">
      <PersonTarget entry={entry} className="flex w-full min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2">
        <span className={`rounded-full ring-2 ring-offset-2 ring-offset-transparent ${look.ring}`}>
          <PersonAvatar entry={entry} size={look.avatar} />
        </span>
        <span className="w-full min-w-0 truncate text-center text-ds-sm font-semibold text-strong">
          <PersonName entry={entry} />
        </span>
        <LevelChip level={entry.level} />
        <span className="text-ds-xs text-muted">{formatXp(entry.xp)}</span>
      </PersonTarget>
      <PodiumStep place={place} art={plate && <PersonArt url={plate} active={hover.active} step />} />
    </li>
  )
}

export default PodiumCard
