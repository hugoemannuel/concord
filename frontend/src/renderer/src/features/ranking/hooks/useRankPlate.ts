import { useUserLook } from '../../profile/store/profileStore'
import type { RankingEntry } from '../api/ranking'
import { plateOf } from '../lib/ranking'

/**
 * A faixa da linha, a mais nova conhecida (como o avatar e o nome): quem troca
 * de faixa vê a nova sem reabrir o rank. A Pessoa oculta não mostra nada.
 */
export function useRankPlate(entry: RankingEntry): string | null {
  const known = useUserLook(entry.hidden ? undefined : entry.user_id, {
    name: '',
    nameplateUrl: plateOf(entry)
  })
  return known.nameplateUrl
}
