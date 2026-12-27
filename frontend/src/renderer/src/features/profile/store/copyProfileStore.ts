import { create } from 'zustand'

// "Copiar perfil": de quem é o perfil que espera a confirmação. O cartão fecha
// ao pedir, então a janela mora no App (CopyProfileHost).

export interface CopyProfileTarget {
  userId: string
  name: string
  /** O cartão mostrava o perfil da pessoa neste servidor. */
  serverId?: string
}

interface CopyProfileState {
  target: CopyProfileTarget | null
  ask: (target: CopyProfileTarget) => void
  close: () => void
}

export const useCopyProfileStore = create<CopyProfileState>()((set) => ({
  target: null,
  ask: (target) => set({ target }),
  close: () => set({ target: null })
}))
