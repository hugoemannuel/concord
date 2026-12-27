import { useHoverActive } from '../../../shared/hooks/useHoverActive'
import type { RankingEntry } from '../api/ranking'
import { useRankArt } from '../hooks/useRankPlate'
import { mineRowClass, positionLabel } from '../lib/ranking'
import LevelChip from './LevelChip'
import { PersonAvatar, PersonName, PersonTarget } from './PersonIdentity'
import { PersonArt, RowXp } from './RankArt'

/** Uma linha do ranking (4º em diante), com o banner do usuário ao fundo; clicar abre o cartão de perfil. */
function RankRow({ entry, isMe }: { entry: RankingEntry; isMe: boolean }): React.JSX.Element {
  const hover = useHoverActive()
  const art = useRankArt(entry)
  const border = art ? 'border border-subtle hover:border-normal' : ''
  return (
    <li {...hover.bind}>
      <PersonTarget
        entry={entry}
        className={`group relative isolate flex min-h-14 w-full items-center gap-3 overflow-hidden rounded-xl px-3.5 py-2 text-left ${border} ${mineRowClass(isMe)}`}
      >
        <PersonArt art={art} active={hover.active} highlight={isMe} />
        <span className="w-10 shrink-0 text-right text-ds-sm font-bold tabular-nums text-muted">
          {positionLabel(entry.position)}
        </span>
        <PersonAvatar entry={entry} size={36} active={hover.active} />
        <span className="min-w-0 flex-1 truncate text-ds-sm font-semibold text-strong">
          <PersonName entry={entry} />
        </span>
        <RowXp xp={entry.xp} onArt={art !== null} />
        <LevelChip level={entry.level} />
      </PersonTarget>
    </li>
  )
}

export default RankRow
