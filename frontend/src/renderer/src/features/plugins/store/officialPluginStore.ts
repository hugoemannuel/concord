import { create } from 'zustand'

interface OfficialPluginState {
  /** O plugin da Salinha com o cartão aberto em Configurações → Plugins. */
  openId: string | null
  toggle: (id: string) => void
}

export const useOfficialPluginStore = create<OfficialPluginState>()((set) => ({
  openId: null,
  toggle: (id) => set((s) => ({ openId: s.openId === id ? null : id }))
}))
