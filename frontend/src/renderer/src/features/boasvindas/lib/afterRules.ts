import { rulesPendingIn, useBoasVindasStore } from '../store/boasVindasStore'

/** Roda a ação; quem ainda não aceitou as regras do servidor vai a elas. */
export function afterRules(serverId: string, run: () => void): void {
  if (rulesPendingIn(serverId)) useBoasVindasStore.getState().openEntry(serverId)
  else run()
}
