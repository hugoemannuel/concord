import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { deleteCS2Account, fetchCS2Account, saveCS2Account, type CS2AccountView } from '../api/cs2'
import { errorMessage, parseNickname } from '../lib/cs2'

interface CS2State {
  /** null: ainda não carregou. */
  view: CS2AccountView | null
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

export const useCS2Store = create<CS2State>()((set) => {
  const run = async (call: () => Promise<CS2AccountView>): Promise<boolean> => {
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
        set({ view: await fetchCS2Account() })
      } catch {
        // Sem rede: fica com o que tinha.
      }
    },

    save: (raw) => {
      const nickname = parseNickname(raw)
      if (!nickname) {
        set({ error: errorMessage('invalid_nickname') })
        return Promise.resolve(false)
      }
      return run(() => saveCS2Account(nickname))
    },

    unlink: () => run(deleteCS2Account),

    reset: () => set(INITIAL)
  }
})
