import { deleteRiotAccount, fetchRiotAccount, saveRiotAccount } from '../../riot/api/riot'
import { errorMessage as riotError, parseRiotId } from '../../riot/lib/riot'
import { deleteCS2Account, fetchCS2Account, saveCS2Account } from '../api/cs2'
import { deleteDotaAccount, fetchDotaAccount, saveDotaAccount } from '../api/dota'
import { errorMessage as cs2Error, parseNickname } from '../lib/cs2'
import { errorMessage as dotaError, parseDotaId } from '../lib/dota'
import { createAccountStore } from './contaDeJogo'

export const useRiotStore = createAccountStore({
  fetch: fetchRiotAccount,
  unlink: deleteRiotAccount,
  save: (raw: string, platform: string) => {
    const parsed = parseRiotId(raw)
    return parsed ? saveRiotAccount(parsed.id, platform) : null
  },
  invalid: 'invalid_riot_id',
  errorMessage: riotError
})

export const useDotaStore = createAccountStore({
  fetch: fetchDotaAccount,
  unlink: deleteDotaAccount,
  save: (raw: string) => {
    const id = parseDotaId(raw)
    return id ? saveDotaAccount(id) : null
  },
  invalid: 'invalid_id',
  errorMessage: dotaError
})

export const useCS2Store = createAccountStore({
  fetch: fetchCS2Account,
  unlink: deleteCS2Account,
  save: (raw: string) => {
    const nickname = parseNickname(raw)
    return nickname ? saveCS2Account(nickname) : null
  },
  invalid: 'invalid_nickname',
  errorMessage: cs2Error
})

/** As contas de jogo de quem entrou (a entrada "Contas de jogo" das configurações depende delas). */
export async function loadGameAccounts(): Promise<void> {
  await Promise.all([useRiotStore.getState().load(), useDotaStore.getState().load(), useCS2Store.getState().load()])
}

export function resetGameAccounts(): void {
  useRiotStore.getState().reset()
  useDotaStore.getState().reset()
  useCS2Store.getState().reset()
}

/** "Contas de jogo" aparece com alguma integração de jogo ligada no servidor. */
export function useGameAccountsEnabled(): boolean {
  const riot = useRiotStore((s) => Boolean(s.view?.enabled))
  const dota = useDotaStore((s) => Boolean(s.view?.enabled))
  const cs2 = useCS2Store((s) => Boolean(s.view?.enabled))
  return riot || dota || cs2
}
