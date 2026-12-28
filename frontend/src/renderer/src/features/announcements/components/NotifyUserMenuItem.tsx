import { useAuthStore } from '../../auth/store/authStore'
import { isBotUser } from '../../music/lib/bots'
import { useAvisosStore } from '../store/avisosStore'
import { useNotifyUserModalStore } from '../store/notifyUserModalStore'

interface NotifyUserMenuItemProps {
  userId: string
  name: string
  username?: string
  avatarUrl?: string | null
  isBot?: boolean
  itemClass: string
  close: () => void
}

/**
 * Item "Notificar" no menu de contexto de outro usuário, visível apenas para o
 * time tech (TECH_TEAM_USER_IDS) e oculto para si mesmo e bots.
 */
function NotifyUserMenuItem({
  userId,
  name,
  username,
  avatarUrl,
  isBot,
  itemClass,
  close
}: NotifyUserMenuItemProps): React.JSX.Element | null {
  const canManage = useAvisosStore((s) => s.canManage)
  const meId = useAuthStore((s) => s.user?.id)
  if (!canManage || !userId || userId === meId || isBot || isBotUser(userId)) return null

  const handleClick = (): void => {
    close()
    useNotifyUserModalStore.getState().open({ userId, name, username, avatarUrl })
  }

  return (
    <>
      <div className="my-1 h-px bg-fg/10" />
      <button role="menuitem" onClick={handleClick} className={itemClass}>
        Notificar
      </button>
    </>
  )
}

export default NotifyUserMenuItem
