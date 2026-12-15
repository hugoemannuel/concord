import Avatar from '../../../../shared/ui/Avatar'
import type { UserRow } from '../../api/admin'
import { personName, userMarkers } from '../../lib/accounts'
import { dateLabel } from '../../lib/format'
import { Markers } from '../Markers'
import { userRowId } from '../../lib/rowIds'

/** As contas da busca; clicar abre o detalhe. */
export function UserList({
  users,
  selected,
  onOpen
}: {
  users: UserRow[]
  selected: string | null
  onOpen: (id: string) => void
}): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-1">
      {users.map((u) => (
        <li key={u.id}>
          <button
            id={userRowId(u.id)}
            type="button"
            onClick={() => onOpen(u.id)}
            aria-current={u.id === selected || undefined}
            className={`focus-ring flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-fg/5 ${
              u.id === selected ? 'bg-fg/10' : ''
            }`}
          >
            <Avatar name={personName(u)} avatarUrl={u.avatar_url} size={36} animate="never" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-ds-sm font-medium text-strong">{personName(u)}</span>
              <span className="truncate text-ds-xs text-muted">
                @{u.username} · criada em {dateLabel(u.created_at)}
              </span>
              <Markers items={userMarkers(u)} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
