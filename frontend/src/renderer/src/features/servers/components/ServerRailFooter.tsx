import { DiamondIcon } from '../../../shared/ui/icons'
import ApoioRailButton from '../../apoio/components/ApoioRailButton'
import { HUB_PATH, isHubPath } from '../../improvements/lib/hub'
import TeamRailButton from '../../team/components/TeamRailButton'
import { TEAM_PATH, isTeamPath } from '../../team/lib/teamArea'
import { RailNavButton } from './ServerRailButtons'

interface ServerRailFooterProps {
  pathname: string
  proposalsBadge: number
  onGo: (path: string) => void
}

/** Rodapé fixo do trilho: as funções da Salinha, separadas dos servidores (que rolam acima). */
function ServerRailFooter({ pathname, proposalsBadge, onGo }: ServerRailFooterProps): React.JSX.Element {
  return (
    <div
      data-rail-footer
      role="group"
      aria-label="Atalhos da Salinha"
      className="flex w-full shrink-0 flex-col items-center gap-2 pb-3"
    >
      <div className="h-0.5 w-8 rounded-full bg-fg/10" />

      {/* Aba do diamante: Propostas, Novidades e Rank global */}
      <RailNavButton
        label="Melhorias"
        active={isHubPath(pathname)}
        badge={proposalsBadge}
        icon={(cls) => <DiamondIcon className={cls} />}
        onClick={() => onGo(HUB_PATH)}
      />

      {/* Campanha de apoio: só enquanto está aberta */}
      <ApoioRailButton />

      {/* Área do time: painel, denúncias e observabilidade (só o time vê) */}
      <TeamRailButton active={isTeamPath(pathname)} onClick={() => onGo(TEAM_PATH)} />
    </div>
  )
}

export default ServerRailFooter
