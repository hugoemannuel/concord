import Avatar from '../../../shared/ui/Avatar'
import CloseButton from '../../../shared/ui/CloseButton'
import Switch from '../../../shared/ui/Switch'
import type { ScreenEntry } from '../lib/screenWatch'
import { useCallStore, type CallUserInfo } from '../store/callStore'
import { SoloAudioButton } from './SoloAudioButton'
import { StreamVolume } from './StreamAudioControls'

/**
 * Uma live no painel: a chave põe ou tira da minha tela (sem mudar o foco: quem
 * quer focar clica na live) e, se estou assistindo, volume e "só esta".
 */
export function LiveRow({
  entry,
  user
}: {
  entry: ScreenEntry
  user: CallUserInfo
}): React.JSX.Element {
  const focused = useCallStore((s) => s.focusedScreenUserId)
  const watchScreen = useCallStore((s) => s.watchScreen)
  const stopWatching = useCallStore((s) => s.stopWatchingScreen)
  const setFocused = useCallStore((s) => s.setFocusedScreenUser)
  const setWatching = (on: boolean): void => {
    if (!on) return stopWatching(entry.userId)
    // watchScreen foca na live; pela chave, o palco continua como estava.
    watchScreen(entry.userId)
    setFocused(focused)
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg bg-fg/5 p-2.5">
      <div className="flex items-center gap-2.5">
        <Avatar userId={user.id} name={user.display_name} avatarUrl={user.avatar_url} size={32} />
        <span className="min-w-0 flex-1 truncate text-ds-sm font-semibold text-strong">
          {user.display_name}
        </span>
        <Switch
          checked={entry.watching}
          onChange={setWatching}
          label={`Assistir a live de ${user.display_name}`}
        />
      </div>
      {entry.watching ? (
        <div className="flex items-center gap-2">
          <StreamVolume userId={entry.userId} />
          <SoloAudioButton userId={entry.userId} />
        </div>
      ) : (
        <p className="text-ds-xs text-muted">Fora da sua tela: fica num cartão pequeno embaixo.</p>
      )}
    </li>
  )
}

/** "Lives na call": escolher quais lives dos outros ficam na minha tela. */
function LivesPanel({
  lives,
  nameOf,
  onClose
}: {
  /** Lives dos outros (a minha não entra). */
  lives: ScreenEntry[]
  nameOf: (userId: string) => CallUserInfo
  onClose: () => void
}): React.JSX.Element {
  return (
    <section
      aria-label="Lives na call"
      className="absolute bottom-full left-1/2 z-30 mb-2 flex w-80 max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-3 rounded-lg border border-subtle bg-floating p-3 shadow-onyx-glass"
    >
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-ds-md font-semibold text-strong">Lives na call</h2>
        <CloseButton size="sm" onClick={onClose} />
      </div>
      <p className="text-ds-sm text-secondary">
        Escolha quais lives ficam na sua tela. Só muda para você.
      </p>
      <ul className="flex flex-col gap-2">
        {lives.map((entry) => (
          <LiveRow key={entry.userId} entry={entry} user={nameOf(entry.userId)} />
        ))}
      </ul>
    </section>
  )
}

export default LivesPanel
