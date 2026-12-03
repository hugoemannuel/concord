import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import {
  deleteRiotAccount,
  fetchRiotAccount,
  saveRiotAccount,
  type RiotAccountView
} from '../api/riot'
import { errorMessage, parseRiotId } from '../lib/riot'

interface RiotState {
  /** null: ainda não carregou. */
  view: RiotAccountView | null
  busy: boolean
  error: string | null
  load: () => Promise<void>
  save: (raw: string, platform: string) => Promise<boolean>
  unlink: () => Promise<boolean>
  reset: () => void
}

const INITIAL = { view: null, busy: false, error: null }

const failure = (err: unknown): string =>
  errorMessage(err instanceof ApiError ? err.code : undefined)

export const useRiotStore = create<RiotState>()((set) => {
  const run = async (call: () => Promise<RiotAccountView>): Promise<boolean> => {
    set({ busy: true, error: null })
    try {
      set({ view: await call(), busy: false })
      return true
    } catch (err) {
      set({ busy: false, error: failure(err) })
      return false
    }
  }

  return {
    ...INITIAL,

    load: async () => {
      try {
        set({ view: await fetchRiotAccount() })
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    save: (raw, platform) => {
      const parsed = parseRiotId(raw)
      if (!parsed) {
        set({ error: errorMessage('invalid_riot_id') })
        return Promise.resolve(false)
      }
      return run(() => saveRiotAccount(parsed.id, platform))
    },

    unlink: () => run(deleteRiotAccount),

    reset: () => set(INITIAL)
  }
})
