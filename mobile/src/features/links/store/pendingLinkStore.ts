import { create } from 'zustand'

/** Link que chegou de fora e espera para abrir: a sessão carregar ou a pessoa entrar na conta. */
interface PendingLinkState {
  path: string | null
  set: (path: string) => void
  clear: () => void
}

export const usePendingLinkStore = create<PendingLinkState>()((set) => ({
  path: null,
  set: (path) => set({ path }),
  clear: () => set({ path: null })
}))
