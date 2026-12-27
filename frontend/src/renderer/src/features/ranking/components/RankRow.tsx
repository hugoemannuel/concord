import { useHoverActive } from '../../../shared/hooks/useHoverActive'
import type { RankingEntry } from '../api/ranking'
import { useRankPlate } from '../hooks/useRankPlate'
import { mineRowClass, positionLabel } from '../lib/ranking'
import LevelChip from './LevelChip'
import { PersonAvatar, PersonName, PersonTarget } from './PersonIdentity'
import { PersonArt, RowXp } from './RankArt'

/** Uma linha do ranking (4º em diante); clicar abre o cartão de perfil. */
function RankRow({ entry, isMe }: { entry: RankingEntry; isMe: boolean }): React.JSX.Element {
  const hover = useHoverActive()
  const plate = useRankPlate(entry)
  return (
    <li {...hover.bind}>
      <PersonTarget
        entry={entry}
        className={`group relative isolate flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${mineRowClass(isMe)}`}
      >
        <PersonArt url={plate} active={hover.active} highlight={isMe} />
        <span className="w-10 shrink-0 text-right text-ds-sm font-bold tabular-nums text-muted">
          {positionLabel(entry.position)}
        </span>
        <PersonAvatar entry={entry} size={36} />
        <span className="min-w-0 flex-1 truncate text-ds-sm font-semibold text-strong">
          <PersonName entry={entry} />
        </span>
        <RowXp xp={entry.xp} onArt={plate !== null} />
        <LevelChip level={entry.level} />
      </PersonTarget>
    </li>
  )
}

export default RankRow
