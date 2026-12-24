import { create } from 'zustand'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { useMyBotsStore } from './myBotsStore'

export type BotTab = 'comecar' | 'perfil' | 'acesso' | 'avancado'

/** Qual bot está aberto em Configurações → Bots e API, e em que aba. */
interface BotsPageState {
  botId: string | null
  tab: BotTab
  openBot: (botId: string, tab?: BotTab) => void
  /** Com o perfil por salvar, não troca (o editor avisa). */
  setTab: (tab: BotTab) => void
  /** Volta para a lista; com o perfil por salvar, não sai. */
  close: () => void
  /** Volta para a lista de qualquer jeito; o token recém-criado some junto. */
  leave: () => void
}

/** Perfil ou regra por salvar: marca a tentativa, e o editor avisa. */
export function blocked(): boolean {
  if (!useSettingsStore.getState().dirty) return false
  useSettingsStore.setState({ blockedAt: Date.now() })
  return true
}

export const useBotsPageStore = create<BotsPageState>()((set, get) => ({
  botId: null,
  tab: 'comecar',
  openBot: (botId, tab = 'comecar') => set({ botId, tab }),
  setTab: (tab) => {
    if (tab !== get().tab && !blocked()) set({ tab })
  },
  close: () => {
    if (!blocked()) get().leave()
  },
  leave: () => {
    const { botId } = get()
    if (botId) useMyBotsStore.getState().forgetToken(botId)
    set({ botId: null, tab: 'comecar' })
  }
}))

// Fechou as Configurações com a ficha aberta: a próxima visita começa na lista,
// e o token não fica guardado.
useSettingsStore.subscribe((now, before) => {
  if (before.open && !now.open) useBotsPageStore.getState().leave()
})
