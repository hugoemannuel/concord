import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import type { ScreenEntry } from '../lib/screenWatch'
import { useCallStore, type CallUserInfo } from '../store/callStore'

/**
 * Chip horizontal compacto para lives da call que ainda não estou assistindo:
 * evita que o nameplate cubra o botão "Assistir" e não rouba altura do palco.
 */
function UnwatchedLiveChip({
  entry,
  user
}: {
  entry: ScreenEntry
  user: CallUserInfo
}): React.JSX.Element {
  const watchScreen = useCallStore((s) => s.watchScreen)

  return (
    <div className="flex max-w-full items-center gap-2 rounded-lg border border-subtle bg-secondary px-2.5 py-1.5 shadow-sm">
      <Avatar userId={user.id} name={user.display_name} avatarUrl={user.avatar_url} size={24} />
      <span className="min-w-0 max-w-36 truncate text-ds-xs font-semibold text-strong">
        {user.display_name}
      </span>
      <span className="shrink-0 rounded bg-danger-strong px-1.5 py-0.5 text-ds-xxs font-bold uppercase tracking-wide text-white">
        Ao vivo
      </span>
      <Button size="sm" variant="success" onClick={() => watchScreen(entry.userId)}>
        Assistir
      </Button>
    </div>
  )
}

export default UnwatchedLiveChip
