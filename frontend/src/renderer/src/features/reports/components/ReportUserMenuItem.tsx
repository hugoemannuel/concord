import { useAuthStore } from '../../auth/store/authStore'
import { isBotUser } from '../../music/lib/bots'
import { useReportModalStore } from '../store/reportModalStore'

interface ReportUserMenuItemProps {
  userId: string
  name: string
  username?: string
  avatarUrl?: string | null
  serverId?: string
  itemClass: string
  close: () => void
}

/** Item de denúncia no menu de contexto de outro usuário (oculto para si mesmo e bots). */
function ReportUserMenuItem({
  userId,
  name,
  username,
  avatarUrl,
  serverId,
  itemClass,
  close
}: ReportUserMenuItemProps): React.JSX.Element | null {
  const meId = useAuthStore((s) => s.user?.id)
  if (!userId || userId === meId || isBotUser(userId)) return null

  const handleClick = (): void => {
    close()
    useReportModalStore.getState().openProfile({
      userId,
      displayName: name,
      username,
      avatarUrl,
      serverId
    })
  }
  return (
    <>
      <div className="my-1 h-px bg-fg/10" />
      <button role="menuitem" onClick={handleClick} className={`${itemClass} text-danger`}>
        Denunciar perfil
      </button>
    </>
  )
}

export default ReportUserMenuItem
