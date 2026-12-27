import { activityLine, type PresenceActivity } from '../../../activity/lib/presenceActivity'
import type { ListeningActivity } from '../../../activity/lib/listeningActivity'
import { ListeningNow, PlayingNow } from '../../../activity/components/ProfileActivities'
import GameIcon from '../../../activity/components/GameIcon'
import MusicIcon from '../../../activity/components/MusicIcon'
import { useAuthStore } from '../../../auth/store/authStore'
import Avatar from '../../../../shared/ui/Avatar'
import SectionHeader from '../../../../shared/ui/SectionHeader'

function MemberLine({
  game,
  listening
}: {
  game: PresenceActivity | null
  listening: ListeningActivity | null
}): React.JSX.Element {
  const line = activityLine({
    activity: game,
    listening,
    inVoice: false,
    note: null,
    statusLabel: 'Online'
  })
  return (
    <span className="flex min-w-0 items-center gap-1 text-ds-xs text-muted">
      {(line.kind === 'game' || line.kind === 'app') && game && (
        <GameIcon name={game.name} kind={game.kind} className="h-3.5 w-3.5 shrink-0" />
      )}
      {line.kind === 'listening' && listening && (
        <MusicIcon app={listening.app} className="h-3.5 w-3.5" />
      )}
      <span className="truncate">{line.text}</span>
    </span>
  )
}

/**
 * "Como os outros te veem": o cartão de perfil e a linha da lista de membros
 * com exatamente o que seria enviado agora.
 */
export function ActivityPreview({
  game,
  listening
}: {
  game: PresenceActivity | null
  listening: ListeningActivity | null
}): React.JSX.Element {
  const user = useAuthStore((s) => s.user)
  const name = user?.display_name || user?.username || ''
  return (
    <aside aria-label="Prévia" className="flex min-w-0 flex-[1_1_18rem] flex-col gap-3">
      <SectionHeader as="h2">Como os outros te veem</SectionHeader>
      <div className="rounded-lg border border-subtle bg-surface p-4">
        <div className="flex items-center gap-3">
          <Avatar userId={user?.id} name={name} avatarUrl={user?.avatar_url} size={40} />
          <span className="min-w-0">
            <span className="block truncate text-ds-md font-semibold text-strong">{name}</span>
            <span className="block truncate text-ds-sm text-secondary">@{user?.username}</span>
          </span>
        </div>
        {!game && !listening && (
          <p className="mt-3 rounded-lg bg-fg/5 p-2.5 text-ds-sm text-muted">
            Nada aparece agora: para os outros você está só online.
          </p>
        )}
        {game && <PlayingNow game={game} />}
        {listening && <ListeningNow listening={listening} />}
      </div>
      <div className="rounded-lg bg-input p-3">
        <SectionHeader as="p">Na lista de membros</SectionHeader>
        <div className="mt-2 flex items-center gap-2.5">
          <Avatar userId={user?.id} name={name} avatarUrl={user?.avatar_url} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-ds-md font-medium text-strong">{name}</span>
            <MemberLine game={game} listening={listening} />
          </span>
        </div>
      </div>
    </aside>
  )
}
