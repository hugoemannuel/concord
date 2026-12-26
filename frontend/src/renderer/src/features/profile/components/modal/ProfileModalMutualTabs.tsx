import type { PublicUser } from '../../../auth/store/authStore'
import type { MutualServer } from '../../../friends/api/friends'
import Avatar from '../../../../shared/ui/Avatar'
import ServerIcon from '../../../../shared/ui/ServerIcon'
import { ProfileInfoSkeleton } from '../../../../shared/ui/skeleton/layouts'

function EmptyList({ message }: { message: string }): React.JSX.Element {
  return (
    <p className="rounded-lg bg-input px-4 py-6 text-center text-ds-sm text-muted">{message}</p>
  )
}

/** Aba "Servidores em comum": clicar abre o servidor e fecha a tela de perfil. */
export function MutualServersTab({
  servers,
  loading,
  onSelect
}: {
  servers: MutualServer[]
  loading: boolean
  onSelect: (serverId: string) => void
}): React.JSX.Element {
  if (loading) return <ProfileInfoSkeleton sections={3} />
  if (servers.length === 0) return <EmptyList message="Nenhum servidor em comum." />
  return (
    <ul className="flex flex-col gap-1">
      {servers.map((sv) => (
        <li key={sv.id}>
          <button
            type="button"
            onClick={() => onSelect(sv.id)}
            className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-lg bg-input px-3 py-2 text-left transition-colors hover:bg-fg/10"
          >
            <ServerIcon name={sv.name} iconUrl={sv.icon_url} size="md" shape="xl" />
            <span className="min-w-0 flex-1 truncate text-ds-sm font-medium text-strong">
              {sv.name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Aba "Amigos em comum": clicar abre a tela de perfil daquela pessoa. */
export function MutualFriendsTab({
  friends,
  loading,
  onSelect
}: {
  friends: PublicUser[]
  loading: boolean
  onSelect: (friend: PublicUser) => void
}): React.JSX.Element {
  if (loading) return <ProfileInfoSkeleton sections={3} />
  if (friends.length === 0) return <EmptyList message="Nenhum amigo em comum." />
  return (
    <ul className="flex flex-col gap-1">
      {friends.map((f) => {
        const name = f.display_name || f.username
        return (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => onSelect(f)}
              className="focus-ring flex w-full cursor-pointer items-center gap-3 rounded-lg bg-input px-3 py-2 text-left transition-colors hover:bg-fg/10"
            >
              <Avatar userId={f.id} name={name} avatarUrl={f.avatar_url} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-ds-sm font-medium text-strong">{name}</span>
                {f.username && (
                  <span className="block truncate text-ds-xs text-muted">@{f.username}</span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
