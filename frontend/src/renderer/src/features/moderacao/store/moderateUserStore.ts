import { create } from 'zustand'

export interface ModerateUserTarget {
  userId: string
  name: string
}

interface ModerateUserState {
  target: ModerateUserTarget | null
  open: (target: ModerateUserTarget) => void
  close: () => void
}

/** De quem é a janela "Moderar" aberta. */
export const useModerateUserStore = create<ModerateUserState>()((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null })
}))
