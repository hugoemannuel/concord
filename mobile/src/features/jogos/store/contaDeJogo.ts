import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { ApiError } from '../../../shared/api/client'

/** O que toda conta de jogo tem em comum: ligada no servidor e vinculada ou não. */
export interface AccountView {
  enabled: boolean
  linked: boolean
}

export interface AccountState<V extends AccountView, A extends unknown[]> {
  /** null: ainda não carregou. */
  view: V | null
  /** A última leitura falhou. */
  failed: boolean
  busy: boolean
  error: string | null
  load: () => Promise<void>
  /** Confere o que a pessoa digitou e manda; false = não salvou (o motivo fica em `error`). */
  save: (...input: A) => Promise<boolean>
  unlink: () => Promise<boolean>
  reset: () => void
}

interface AccountCalls<V, A extends unknown[]> {
  fetch: () => Promise<V>
  unlink: () => Promise<V>
  /** O envio já com o texto conferido; null = o formato não serve. */
  save: (...input: A) => Promise<V> | null
  /** O código do erro de formato. */
  invalid: string
  errorMessage: (code?: string) => string
}

const INITIAL = { view: null, failed: false, busy: false, error: null }

/** O store de uma conta de jogo (no desktop, um por jogo, todos com este mesmo desenho). */
export function createAccountStore<V extends AccountView, A extends unknown[]>(calls: AccountCalls<V, A>): UseBoundStore<StoreApi<AccountState<V, A>>> {
  return create<AccountState<V, A>>()((set) => {
    const run = async (call: Promise<V>): Promise<boolean> => {
      set({ busy: true, error: null })
      try {
        set({ view: await call, busy: false })
        return true
      } catch (err) {
        set({ busy: false, error: calls.errorMessage(err instanceof ApiError ? err.code : undefined) })
        return false
      }
    }
    return {
      ...INITIAL,
      load: async () => {
        try {
          set({ view: await calls.fetch(), failed: false })
        } catch {
          // Sem rede: fica com o que tinha.
          set({ failed: true })
        }
      },
      save: (...input) => {
        const sent = calls.save(...input)
        if (sent) return run(sent)
        set({ error: calls.errorMessage(calls.invalid) })
        return Promise.resolve(false)
      },
      unlink: () => run(calls.unlink()),
      reset: () => set(INITIAL)
    }
  })
}
