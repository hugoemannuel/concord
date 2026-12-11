import type { RankingEntry } from '../api/ranking'
import { formatXp, positionLabel } from '../lib/ranking'
import LevelChip from './LevelChip'
import { PersonAvatar, PersonName, PersonTarget } from './PersonIdentity'

/** Uma linha do ranking (4º em diante); clicar abre o cartão de perfil. */
function RankRow({ entry, isMe }: { entry: RankingEntry; isMe: boolean }): React.JSX.Element {
  return (
    <li>
      <PersonTarget
        entry={entry}
        className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${isMe ? 'bg-brand/10' : ''}`}
      >
        <span className="w-10 shrink-0 text-right text-ds-sm font-bold tabular-nums text-muted">
          {positionLabel(entry.position)}
        </span>
        <PersonAvatar entry={entry} size={36} />
        <span className="min-w-0 flex-1 truncate text-ds-sm font-semibold text-strong">
          <PersonName entry={entry} />
        </span>
        <span className="hidden shrink-0 text-ds-xs text-muted sm:inline">{formatXp(entry.xp)}</span>
        <LevelChip level={entry.level} />
      </PersonTarget>
    </li>
  )
}

export default RankRow
