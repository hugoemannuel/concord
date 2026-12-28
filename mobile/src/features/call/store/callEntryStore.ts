import { create } from 'zustand'

/**
 * Estou entrando numa chamada que ainda não começou: saindo da anterior, perguntando ao servidor se cabe ou pedindo o
 * microfone. A sessão fica `idle` nesse meio-tempo (o serviço de microfone do Android não pode subir antes da
 * permissão), e a tela da chamada precisa saber que não é o fim.
 */
interface CallEntryState {
  entering: { id: number; name: string } | null
  /** Começa uma entrada e devolve o número dela; a mais nova vale. */
  start: (name: string) => number
  isCurrent: (id: number) => boolean
  done: (id: number) => void
  /** Desisti antes de começar. */
  cancel: () => void
}

let last = 0

export const useCallEntryStore = create<CallEntryState>()((set, get) => ({
  entering: null,
  start: (name) => {
    const id = ++last
    set({ entering: { id, name } })
    return id
  },
  isCurrent: (id) => get().entering?.id === id,
  done: (id) => {
    if (get().entering?.id === id) set({ entering: null })
  },
  cancel: () => set({ entering: null })
}))
