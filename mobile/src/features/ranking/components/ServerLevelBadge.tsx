import { ServerLevelPill } from '../../serverlevel/components/ServerLevelChip'
import { playServerLevelOf } from '../../serverlevel/lib/serverLevelUpStart'
import type { ServerRankingEntry } from '../api/serverRanking'
import { rankedLevelOf } from '../lib/serverRanking'

/** Selo "Nv. N" do servidor no rank, no material da faixa. Tocar roda a animação do nível; oculto é só o selo. */
export function ServerLevelBadge({ entry }: { entry: ServerRankingEntry }) {
  const ranked = rankedLevelOf(entry)
  if (!ranked) return <ServerLevelPill level={entry.level} />
  return <ServerLevelPill level={entry.level} label={`Ver a animação do nível ${entry.level} de ${entry.name}`} onPress={() => playServerLevelOf(ranked)} />
}
