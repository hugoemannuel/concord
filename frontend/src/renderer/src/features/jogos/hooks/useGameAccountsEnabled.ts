import { useRiotStore } from '../../riot/store/riotStore'

/** "Contas de jogo" aparece com alguma integração de jogo ligada no servidor. */
export function useGameAccountsEnabled(): boolean {
  return useRiotStore((s) => Boolean(s.view?.enabled))
}
