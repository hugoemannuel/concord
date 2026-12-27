import { useState } from 'react'
import { appAccent } from '../../../../../shared/desktopApps'
import { gameAccent } from '../../../../../shared/gameCatalog'
import { activityElapsed, type PresenceActivity } from '../lib/presenceActivity'
import type { NameStyle } from '../../profile/lib/nameStyle'
import { useFriendLook } from '../../personalNotes/hooks/useFriendNames'
import Avatar from '../../../shared/ui/Avatar'
import GameIcon from './GameIcon'
import StyledName from '../../profile/components/StyledName'

/** "há 5 min": o tempo é lido uma vez por montagem (o cartão reabre a cada visita). */
export function Elapsed({ startedAt }: { startedAt: number }): React.JSX.Element {
  const [now] = useState(() => Date.now())
  return <>{activityElapsed(startedAt, now)}</>
}

/** Card da coluna "Atividade": amigo, jogo em destaque e há quanto tempo. */
export function ActivityCard({
  user,
  activity,
  onClick
}: {
  user: {
    id: string
    username: string
    display_name?: string
    avatar_url?: string | null
    avatar_decoration_url?: string | null
    name_style?: NameStyle
  }
  activity: PresenceActivity
  onClick?: () => void
}): React.JSX.Element {
  const accent = gameAccent(activity.name) ?? appAccent(activity.name) ?? '#5865f2'
  const look = useFriendLook(user.id, {
    name: user.display_name || user.username,
    avatarUrl: user.avatar_url,
    decorationUrl: user.avatar_decoration_url
  })
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-subtle bg-floating p-3 text-left transition-colors hover:bg-fg/5"
    >
      <Avatar
        userId={user.id}
        name={look.name}
        avatarUrl={look.avatarUrl}
        decorationUrl={look.decorationUrl}
        size={32}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-ds-sm font-medium text-muted">
          <StyledName name={look.name} userId={user.id} style={look.nicknamed ? null : user.name_style} />
        </p>
        <p className="truncate text-ds-md font-bold text-strong">{activity.name}</p>
        {!activity.hide_time && (
          <p className="truncate text-ds-xs text-muted">
            <Elapsed startedAt={activity.started_at} />
          </p>
        )}
      </div>
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md"
        style={{ background: `${accent}33`, color: accent }}
      >
        <GameIcon
          name={activity.name}
          kind={activity.kind}
          appId={activity.app_id}
          iconHash={activity.icon_hash}
          className="h-6 w-6"
        />
      </span>
    </button>
  )
}
