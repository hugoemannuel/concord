import { create } from 'zustand'

/** Sobe a cada bot instalado: a lista de bots do servidor, aberta por baixo, recarrega. */
interface BotInstallsState {
  version: number
  bump: () => void
}

export const useBotInstallsStore = create<BotInstallsState>()((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 }))
}))
