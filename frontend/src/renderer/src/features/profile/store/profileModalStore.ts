import { create } from 'zustand'
import type { ProfileModalTab } from '../lib/profileModalTabs'
import type { ProfileRelationship } from '../lib/profileRelationship'
import { useProfileCardStore } from './profileCardStore'

// Tela (modal expandido) de perfil completo da pessoa.

export interface ProfileModalTarget {
  userId: string
  name: string
  username?: string
  /** Vínculo já conhecido de onde o perfil abriu (ranking), antes do perfil chegar. */
  relationship?: ProfileRelationship
  /** Aba inicial ao abrir (ex.: clicando em "Servidores em comum" no cartão). */
  initialTab?: ProfileModalTab
}

interface ProfileModalState {
  target: ProfileModalTarget | null
  open: (target: ProfileModalTarget) => void
  close: () => void
}

export const useProfileModalStore = create<ProfileModalState>()((set) => ({
  target: null,
  open: (target) => {
    // Nunca deixa o cartão flutuante aberto por baixo da tela de perfil.
    if (useProfileCardStore.getState().target) {
      useProfileCardStore.getState().close()
    }
    set({ target })
  },
  close: () => set({ target: null })
}))
