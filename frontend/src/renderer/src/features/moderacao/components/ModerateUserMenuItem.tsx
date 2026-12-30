import { useCanModerate } from '../hooks/useCanModerate'
import { useModerateUserStore } from '../store/moderateUserStore'

/** "Moderar conta" no menu de contexto, só para o time e os moderadores globais. */
function ModerateUserMenuItem({
  userId,
  name,
  isBot,
  itemClass,
  close
}: {
  userId: string
  name: string
  isBot?: boolean
  itemClass: string
  close: () => void
}): React.JSX.Element | null {
  if (!useCanModerate(userId, isBot)) return null
  const open = (): void => {
    close()
    useModerateUserStore.getState().open({ userId, name })
  }
  return (
    <>
      <div className="my-1 h-px bg-fg/10" />
      <button role="menuitem" onClick={open} className={`${itemClass} focus-ring text-danger`}>
        Moderar conta
      </button>
    </>
  )
}

export default ModerateUserMenuItem
