import { create } from 'zustand'
import { useMyBotsStore } from './myBotsStore'

export type BotTab = 'comecar' | 'perfil' | 'acesso' | 'avancado'

/** Qual bot está aberto em Configurações → Bots e API, e em que aba. */
interface BotsPageState {
  botId: string | null
  tab: BotTab
  openBot: (botId: string, tab?: BotTab) => void
  setTab: (tab: BotTab) => void
  /** Volta para a lista; o token recém-criado some junto. */
  close: () => void
}

export const useBotsPageStore = create<BotsPageState>()((set, get) => ({
  botId: null,
  tab: 'comecar',
  openBot: (botId, tab = 'comecar') => set({ botId, tab }),
  setTab: (tab) => set({ tab }),
  close: () => {
    const { botId } = get()
    if (botId) useMyBotsStore.getState().forgetToken(botId)
    set({ botId: null, tab: 'comecar' })
  }
}))
