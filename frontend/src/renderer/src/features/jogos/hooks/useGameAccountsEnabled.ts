import { useDotaStore } from '../../dota/store/dotaStore'
import { useRiotStore } from '../../riot/store/riotStore'

/** "Contas de jogo" aparece com alguma integração de jogo ligada no servidor. */
export function useGameAccountsEnabled(): boolean {
  const riot = useRiotStore((s) => Boolean(s.view?.enabled))
  const dota = useDotaStore((s) => Boolean(s.view?.enabled))
  return riot || dota
}
