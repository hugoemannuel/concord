import { useCS2Store } from '../../cs2/store/cs2Store'
import { useDotaStore } from '../../dota/store/dotaStore'
import { useRiotStore } from '../../riot/store/riotStore'

/** "Contas de jogo" aparece com alguma integração de jogo ligada no servidor. */
export function useGameAccountsEnabled(): boolean {
  const riot = useRiotStore((s) => Boolean(s.view?.enabled))
  const dota = useDotaStore((s) => Boolean(s.view?.enabled))
  const cs2 = useCS2Store((s) => Boolean(s.view?.enabled))
  return riot || dota || cs2
}
