import { serverLevelBadge } from '../../serverlevel/lib/serverLevelScene'
import { playServerLevelOf } from '../../serverlevel/lib/serverLevelUpStart'
import '../../serverlevel/components/serverLevelUp.css'
import type { ServerRankingEntry } from '../api/serverRanking'
import { rankedLevelOf } from '../lib/serverRanking'

const CHIP = 'shrink-0 rounded-md px-1.5 py-0.5 text-ds-xs font-bold leading-none'

/**
 * Selo "Nv. N" do servidor no material da faixa (bronze, prata, ouro…), como o
 * do menu do servidor. Clicar toca a animação do nível; oculto é só o selo.
 */
function ServerLevelBadge({ entry }: { entry: ServerRankingEntry }): React.JSX.Element {
  const look = serverLevelBadge(entry.level)
  const ranked = rankedLevelOf(entry)
  if (!ranked) {
    return (
      <span data-tier={look.name} className={`${CHIP} ${look.className}`} style={look.style}>
        Nv. {entry.level}
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={() => playServerLevelOf(ranked)}
      title={`Nível ${entry.level} · ${look.name} · clique para ver a animação`}
      aria-label={`Ver a animação do nível ${entry.level} de ${entry.name}`}
      data-tier={look.name}
      // O ::after estica a área de toque sem mexer no visual do selo.
      className={`relative cursor-pointer transition-transform after:absolute after:-inset-2 after:content-[''] hover:scale-105 active:scale-95 focus-ring ${CHIP} ${look.className}`}
      style={look.style}
    >
      Nv. {entry.level}
    </button>
  )
}

export default ServerLevelBadge
