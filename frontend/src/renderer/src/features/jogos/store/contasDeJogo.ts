import { useCS2Store } from '../../cs2/store/cs2Store'
import { useDotaStore } from '../../dota/store/dotaStore'
import { useRiotStore } from '../../riot/store/riotStore'

/**
 * As contas de jogo de quem entrou (a entrada "Contas de jogo" das
 * configurações depende delas): carrega cada uma depois do login e esquece
 * ao sair.
 */
export function loadGameAccounts(): void {
  void useRiotStore.getState().load()
  void useDotaStore.getState().load()
  void useCS2Store.getState().load()
}

export function resetGameAccounts(): void {
  useRiotStore.getState().reset()
  useDotaStore.getState().reset()
  useCS2Store.getState().reset()
}
