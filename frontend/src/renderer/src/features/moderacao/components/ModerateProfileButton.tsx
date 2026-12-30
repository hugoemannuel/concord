import Button from '../../../shared/ui/Button'
import { BanIcon } from '../../../shared/ui/icons'
import { useCanModerate } from '../hooks/useCanModerate'
import { useModerateUserStore } from '../store/moderateUserStore'

/** "Moderar conta" no cartão de perfil, só para o time e os moderadores globais. */
function ModerateProfileButton({
  userId,
  name,
  isBot,
  onOpen
}: {
  userId: string
  name: string
  isBot?: boolean
  onOpen: () => void
}): React.JSX.Element | null {
  if (!useCanModerate(userId, isBot)) return null
  const open = (): void => {
    onOpen()
    useModerateUserStore.getState().open({ userId, name })
  }
  return (
    <div className="mt-2">
      <Button
        size="sm"
        variant="ghost"
        icon={BanIcon}
        onClick={open}
        className="w-full justify-center text-danger hover:bg-danger/10"
      >
        Moderar conta
      </Button>
    </div>
  )
}

export default ModerateProfileButton
