import { useEffect } from 'react'
import HubCard from '../../../shared/ui/HubCard'
import HubScreen from '../../../shared/ui/HubScreen'
import { ChangelogIcon, CrownIcon, DiamondIcon, GamepadIcon, MembersIcon } from '../../../shared/ui/icons'
import { GAME_SERVERS, gameServersStat } from '../../gameservers/lib/gameServers'
import { useProposalStore } from '../../proposals/store/proposalStore'
import { useRankingStore } from '../../ranking/store/rankingStore'
import { SALINHAS_PATH } from '../../salinhasEmJogo/lib/matches'
import {
  CHANGELOG_PATH,
  GAME_SERVERS_PATH,
  PROPOSALS_PATH,
  RANKING_PATH,
  proposalsStat,
  rankStat
} from '../lib/hub'

interface ViewProps {
  proposalsStat: string | null
  rankStat: string | null
}

/** Tela inicial da aba do diamante: um card para cada assunto. */
export function ImprovementsHubView({ proposalsStat, rankStat }: ViewProps): React.JSX.Element {
  return (
    <HubScreen
      icon={<DiamondIcon className="h-6 w-6 text-brand" />}
      title="Melhorias"
      intro="Ajude a decidir o que vem por aí, veja o que mudou e confira quem manda nas calls."
    >
      <HubCard
        to={PROPOSALS_PATH}
        icon={<DiamondIcon className="size-7" />}
        title="Propostas de melhorias"
        description="Sugira ideias e vote no que o time deve construir."
        stat={proposalsStat}
        tone={{ glow: 'bg-brand', icon: 'text-brand' }}
      />
      <HubCard
        to={CHANGELOG_PATH}
        icon={<ChangelogIcon className="size-7" />}
        title="Novidades"
        description="O que mudou em cada versão da Salinha."
        stat={null}
        tone={{ glow: 'bg-success', icon: 'text-success' }}
      />
      <HubCard
        to={RANKING_PATH}
        icon={<CrownIcon className="size-7" />}
        title="Rank global"
        description="Os 100 maiores níveis da Salinha."
        stat={rankStat}
        tone={{ glow: 'bg-warning', icon: 'text-warning' }}
      />
      <HubCard
        to={GAME_SERVERS_PATH}
        icon={<GamepadIcon className="size-7" />}
        title="Servidores de Jogos"
        description="Minecraft, Terraria e o que vier: os servidores da Salinha para jogar junto."
        stat={gameServersStat(GAME_SERVERS.length)}
        tone={{ glow: 'bg-brand', icon: 'text-brand' }}
      />
      <HubCard
        to={SALINHAS_PATH}
        icon={<MembersIcon className="size-7" />}
        title="Salinhas em Jogo"
        description="Complete o time com gente de outros servidores ou desafie uma salinha inteira."
        stat={null}
        tone={{ glow: 'bg-success', icon: 'text-success' }}
      />
    </HubScreen>
  )
}

function ImprovementsHub(): React.JSX.Element {
  const proposals = useProposalStore((s) => s.proposals)
  const proposalsLoaded = useProposalStore((s) => s.loaded)
  const ranking = useRankingStore((s) => s.ranking)
  const fetchRanking = useRankingStore((s) => s.fetch)

  useEffect(() => {
    void fetchRanking()
  }, [fetchRanking])

  return (
    <ImprovementsHubView
      proposalsStat={proposalsStat(proposals, proposalsLoaded)}
      rankStat={rankStat(ranking !== null, ranking?.me ?? null)}
    />
  )
}

export default ImprovementsHub
