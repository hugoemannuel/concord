import { WrenchIcon } from '../../../shared/ui/icons'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { RailNavButton } from '../../servers/components/ServerRailButtons'

/** Botão da área do time no trilho, abaixo de Melhorias: só existe para o time tech. */
function TeamRailButton({
  active,
  onClick
}: {
  active: boolean
  onClick: () => void
}): React.JSX.Element | null {
  const isTeam = useAvisosStore((s) => s.canManage)
  if (!isTeam) return null
  return (
    <RailNavButton
      label="Área do time"
      active={active}
      badge={0}
      icon={(cls) => <WrenchIcon className={cls} />}
      onClick={onClick}
    />
  )
}

export default TeamRailButton
