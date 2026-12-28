import HoverCard from '../../../shared/ui/HoverCard'
import { useServerLevel } from '../hooks/useServerLevel'
import { remainingText } from '../lib/serverLevel'
import ServerLevelBar from './ServerLevelBar'
import ServerXpExplain from './ServerXpExplain'

/**
 * O nível no topo do menu do servidor. Passar o mouse ou focar explica o XP;
 * clicar (ou tocar) abre o detalhamento, com a mesma explicação.
 */
function ServerLevelCard({
  serverId,
  onOpen
}: {
  serverId: string
  onOpen: () => void
}): React.JSX.Element | null {
  const progress = useServerLevel(serverId)
  if (!progress) return null
  return (
    <HoverCard
      label="Nível do servidor"
      summary={`${remainingText(progress)}.`}
      card={<ServerXpExplain progress={progress} />}
      className="mb-1"
    >
      {({ describedBy }) => (
        <button
          type="button"
          onClick={onOpen}
          aria-describedby={describedBy}
          className="block w-full cursor-pointer rounded-lg border border-subtle bg-fg/5 px-2.5 py-2 text-left hover:bg-fg/10"
        >
          <ServerLevelBar progress={progress} />
          <span className="mt-1.5 block text-ds-xs text-muted">Ver de onde vem o XP</span>
        </button>
      )}
    </HoverCard>
  )
}

export default ServerLevelCard
