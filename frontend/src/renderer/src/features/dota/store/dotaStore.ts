import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import {
  deleteDotaAccount,
  fetchDotaAccount,
  saveDotaAccount,
  type DotaAccountView
} from '../api/dota'
import { errorMessage, parseDotaId } from '../lib/dota'

interface DotaState {
  /** null: ainda não carregou. */
  view: DotaAccountView | null
  busy: boolean
  error: string | null
  load: () => Promise<void>
  save: (raw: string) => Promise<boolean>
  unlink: () => Promise<boolean>
  reset: () => void
}

const INITIAL = { view: null, busy: false, error: null }

const failure = (err: unknown): string =>
  errorMessage(err instanceof ApiError ? err.code : undefined)

export const useDotaStore = create<DotaState>()((set) => {
  const run = async (call: () => Promise<DotaAccountView>): Promise<boolean> => {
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
        set({ view: await fetchDotaAccount() })
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    save: (raw) => {
      const id = parseDotaId(raw)
      if (!id) {
        set({ error: errorMessage('invalid_id') })
        return Promise.resolve(false)
      }
      return run(() => saveDotaAccount(id))
    },

    unlink: () => run(deleteDotaAccount),

    reset: () => set(INITIAL)
  }
})
