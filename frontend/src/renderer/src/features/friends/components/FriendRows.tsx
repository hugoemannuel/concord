import { useNavigate } from 'react-router-dom'
import { ChatBubbleIcon, CheckIcon, DotsIcon, UserIcon, XIcon } from '../../../shared/ui/icons'
import type { PublicUser } from '../../auth/store/authStore'
import { useFriendStore } from '../store/friendStore'
import { usePresenceStatus } from '../../chat/store/chatStore'
import { useProfileModalStore } from '../../profile/store/profileModalStore'
import { useUserMenuStore } from '../../profile/store/userMenuStore'
import { STATUS_META } from '../lib/presenceStatus'
import { showToast } from '../../../shared/store/toastStore'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { ActivityLine } from '../../activity/components/ActivityLine'
import type { PendingRequest } from '../api/friends'
import { pendingCopy } from '../lib/pendingCopy'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { PersonRow, RowAction } from './PersonRow'
import { usePendingActions } from '../hooks/usePendingActions'

function openUserMenu(friend: PublicUser, x: number, y: number): void {
  useUserMenuStore.getState().open({
    userId: friend.id,
    name: friendName(friend, friendNicknames()),
    username: friend.username,
    x,
    y
  })
}

export function FriendRow({ friend }: { friend: PublicUser }): React.JSX.Element {
  const navigate = useNavigate()
  const status = usePresenceStatus(friend.id)
  const note = friend.status_text?.trim()
  const openDm = (): void => void navigate(`/dm/${friend.id}`)
  return (
    <PersonRow
      user={friend}
      showStatus
      subtitle={
        <ActivityLine
          userId={friend.id}
          note={status !== 'offline' ? note : null}
          statusLabel={STATUS_META[status].label}
        />
      }
      onClick={openDm}
      onContextMenu={(e) => {
        e.preventDefault()
        openUserMenu(friend, e.clientX, e.clientY)
      }}
    >
      <RowAction label="Enviar mensagem" onClick={openDm}>
        <ChatBubbleIcon className="h-[18px] w-[18px]" />
      </RowAction>
      <RowAction
        label="Mais"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          openUserMenu(friend, r.left, r.bottom + 4)
        }}
      >
        <DotsIcon className="h-[18px] w-[18px]" />
      </RowAction>
    </PersonRow>
  )
}

export function PendingRow({ request }: { request: PendingRequest }): React.JSX.Element {
  const { incoming, accept, deny } = usePendingActions(request)
  const user = { ...request, id: request.user_id }
  const copy = pendingCopy(incoming)
  const openProfile = (): void =>
    useProfileModalStore.getState().open({
      userId: request.user_id,
      name: request.display_name || request.username,
      username: request.username
    })
  return (
    <PersonRow user={user} showStatus={false} subtitle={copy.subtitle} onClick={openProfile}>
      <RowAction label="Ver perfil" onClick={openProfile}>
        <UserIcon className="h-[18px] w-[18px]" />
      </RowAction>
      {incoming && (
        <RowAction label="Aceitar" tone="accept" onClick={accept}>
          <CheckIcon className="h-5 w-5" />
        </RowAction>
      )}
      <RowAction label={copy.denyLabel} tone="deny" onClick={deny}>
        <XIcon className="h-4 w-4" />
      </RowAction>
    </PersonRow>
  )
}

export function BlockedRow({ user }: { user: PublicUser }): React.JSX.Element {
  const unblock = useFriendStore((s) => s.unblock)
  return (
    <PersonRow user={user} showStatus={false} subtitle="Bloqueado">
      <button
        type="button"
        onClick={() =>
          unblock(user.id).catch((err) =>
            showToast.error(errorMessage(err, 'Falha ao desbloquear.'))
          )
        }
        className="cursor-pointer rounded-md bg-floating px-3 py-1.5 text-ds-sm font-medium text-secondary transition-colors hover:bg-fg/10 hover:text-strong"
      >
        Desbloquear
      </button>
    </PersonRow>
  )
}
