import Button from '../../../shared/ui/Button'
import { FlagIcon } from '../../../shared/ui/icons'
import { useReportModalStore } from '../store/reportModalStore'

interface ReportProfileButtonProps {
  userId: string
  displayName: string
  username?: string
  avatarUrl?: string | null
  serverId?: string
  onOpen?: () => void
}

/** Ação de denunciar perfil no cartão do usuário (inclusive sem vínculo prévio). */
function ReportProfileButton({
  userId,
  displayName,
  username,
  avatarUrl,
  serverId,
  onOpen
}: ReportProfileButtonProps): React.JSX.Element {
  const handleClick = (): void => {
    onOpen?.()
    useReportModalStore.getState().openProfile({
      userId,
      displayName,
      username,
      avatarUrl,
      serverId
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
