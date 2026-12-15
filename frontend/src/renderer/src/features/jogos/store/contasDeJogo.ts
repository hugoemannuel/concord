import { useRiotStore } from '../../riot/store/riotStore'

/**
 * As contas de jogo de quem entrou (a entrada "Contas de jogo" das
 * configurações depende delas): carrega cada uma depois do login e esquece
 * ao sair.
 */
export function loadGameAccounts(): void {
  void useRiotStore.getState().load()
}

export function resetGameAccounts(): void {
  useRiotStore.getState().reset()
}
