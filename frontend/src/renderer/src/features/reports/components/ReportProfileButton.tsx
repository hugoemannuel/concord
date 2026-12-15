import Button from '../../../shared/ui/Button'
import { FlagIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../../servers/store/serverStore'
import { useReportModalStore } from '../store/reportModalStore'

interface ReportProfileButtonProps {
  userId: string
  displayName: string
  username?: string
  avatarUrl?: string | null
  inServer?: boolean
  hidden?: boolean
  onOpen?: () => void
}

/** Ação de denunciar perfil no cartão do usuário (inclusive sem vínculo prévio). */
function ReportProfileButton({
  userId,
  displayName,
  username,
  avatarUrl,
  inServer = false,
  hidden = false,
  onOpen
}: ReportProfileButtonProps): React.JSX.Element | null {
  const serverId = useServerStore((s) => s.currentServer?.id)
  if (hidden) return null
  const handleClick = (): void => {
    onOpen?.()
    useReportModalStore.getState().openProfile({
      userId,
      displayName,
      username,
      avatarUrl,
      serverId: inServer ? serverId : undefined
    })
  }
  return (
    <div className="mt-2">
      <Button
        size="sm"
        variant="ghost"
        icon={FlagIcon}
        onClick={handleClick}
        className="w-full justify-center text-danger hover:bg-danger/10"
      >
        Denunciar perfil
      </Button>
    </div>
  )
}

export default ReportProfileButton
