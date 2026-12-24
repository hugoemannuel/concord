// Cópia do desktop (frontend/src/renderer/src/features/bots/store/myBotsStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import { createBot, deleteBot, listMyBots, type Bot } from '../api/bots'

/** Os bots da pessoa (Configurações → Bots e API). */
interface MyBotsState {
  bots: Bot[] | null
  failed: boolean
  /** Tokens recém-criados, só na memória: o servidor não os mostra de novo. */
  tokens: Record<string, string>
  load: () => Promise<void>
  /** Cria e devolve o bot; o token fica em `tokens` até a ficha fechar. */
  create: (name: string) => Promise<Bot>
  /** A ficha nova depois de salvar. */
  replace: (bot: Bot) => void
  remove: (botId: string) => Promise<void>
  keepToken: (botId: string, token: string) => void
  forgetToken: (botId: string) => void
  reset: () => void
}

const EMPTY = { bots: null, failed: false, tokens: {} }

/** Sobe a cada mudança na lista: a resposta de um `load` mais velho é descartada. */
let version = 0

export const useMyBotsStore = create<MyBotsState>()((set) => ({
  ...EMPTY,

  load: async () => {
    set({ failed: false })
    const mine = ++version
    try {
      const bots = await listMyBots()
      if (mine === version) set({ bots })
    } catch {
      if (mine === version) set({ failed: true })
    }
  },

  create: async (name) => {
    const account = useAuthStore.getState().user?.id
    const { bot, token } = await createBot(name.trim())
    // Saiu da conta enquanto criava: o bot e o token são da anterior.
    if (useAuthStore.getState().user?.id !== account) return bot
    version++
    set((s) => ({ bots: [...(s.bots ?? []), bot], tokens: { ...s.tokens, [bot.id]: token } }))
    return bot
  },

  replace: (bot) => {
    version++
    set((s) => ({ bots: s.bots?.map((b) => (b.id === bot.id ? bot : b)) ?? null }))
  },

  remove: async (botId) => {
    await deleteBot(botId)
    version++
    set((s) => ({ bots: s.bots?.filter((b) => b.id !== botId) ?? null }))
  },

  keepToken: (botId, token) => set((s) => ({ tokens: { ...s.tokens, [botId]: token } })),

  forgetToken: (botId) =>
    set((s) => ({ tokens: Object.fromEntries(Object.entries(s.tokens).filter(([id]) => id !== botId)) })),

  reset: () => {
    version++
    set(EMPTY)
  }
}))

// Trocou de conta: os bots e os tokens da anterior não ficam na memória.
useAuthStore.subscribe((now, before) => {
  if (now.user?.id !== before.user?.id) useMyBotsStore.getState().reset()
})
