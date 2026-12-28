import HoverCard from '../../../shared/ui/HoverCard'
import { useServerLevel } from '../hooks/useServerLevel'
import { remainingText } from '../lib/serverLevel'
import ServerLevelChip from './ServerLevelChip'
import ServerXpExplain from './ServerXpExplain'

/**
 * O selo de nível no cabeçalho do servidor. Clicar toca a animação; passar o
 * mouse ou focar explica o XP. No toque, a explicação está no menu do servidor.
 */
function ServerLevelHeaderChip({ serverId }: { serverId: string }): React.JSX.Element | null {
  const progress = useServerLevel(serverId)
  if (!progress) return null
  return (
    <HoverCard
      label="Nível do servidor"
      summary={`${remainingText(progress)}.`}
      card={<ServerXpExplain progress={progress} />}
      side="bottom"
      className="flex shrink-0"
    >
      {({ describedBy }) => <ServerLevelChip serverId={serverId} describedBy={describedBy} />}
    </HoverCard>
  )
}

export default ServerLevelHeaderChip
