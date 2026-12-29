import { create } from 'zustand'

export interface NotifyUserTarget {
  userId: string
  name: string
  username?: string
  avatarUrl?: string | null
}

interface NotifyUserModalState {
  target: NotifyUserTarget | null
  open: (target: NotifyUserTarget) => void
  close: () => void
}

/** Controla o modal de envio de aviso direto a um usuário (botão direito do time tech). */
export const useNotifyUserModalStore = create<NotifyUserModalState>((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null })
}))
