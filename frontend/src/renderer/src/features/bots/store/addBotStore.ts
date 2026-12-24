import { create } from 'zustand'
import { botIdFromInput } from '../lib/addBotLink'

/**
 * Bot esperando a confirmação "Adicionar ao servidor". O AddBotHost, dentro do
 * app logado, mostra. Quem abriu o link sem estar logado reencontra o bot depois
 * de entrar: o id fica no sessionStorage da aba.
 */
interface AddBotState {
  botId: string | null
  /** O servidor de onde a pessoa veio (já marcado na lista). */
  serverId: string | null
  /** Sobe a cada instalação: as listas abertas recarregam. */
  version: number
  open: (botId: string, serverId?: string) => void
  installed: () => void
  close: () => void
}

const KEY = 'salinha-add-bot'

function remembered(): string | null {
  try {
    return botIdFromInput(sessionStorage.getItem(KEY) ?? '')
  } catch {
    return null
  }
}

function remember(botId: string | null): void {
  try {
    if (botId) sessionStorage.setItem(KEY, botId)
    else sessionStorage.removeItem(KEY)
  } catch {
    // Sem armazenamento: vale o que está em memória.
  }
}

export const useAddBotStore = create<AddBotState>()((set) => ({
  botId: remembered(),
  serverId: null,
  version: 0,
  open: (botId, serverId) => {
    remember(botId)
    set({ botId, serverId: serverId ?? null })
  },
  installed: () => set((s) => ({ version: s.version + 1 })),
  close: () => {
    remember(null)
    set({ botId: null, serverId: null })
  }
}))
