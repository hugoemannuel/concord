import { create } from 'zustand'
import { prefersReducedMotion } from '../../levels/lib/sceneRunner'

// Animações de super reação em cena. Só entra o que acontece ao vivo (o meu
// clique e o evento do WS); abrir a conversa depois não passa por aqui.

/** Quantas estouram ao mesmo tempo; as que passam disso só acendem o chip. */
export const MAX_SUPER_BURSTS = 6

export interface SuperBurst {
  id: number
  messageId: string
  emoji: string
}

interface SuperBurstState {
  bursts: SuperBurst[]
  play: (messageId: string, emoji: string) => void
  finish: (id: number) => void
}

let nextId = 1

/** Janela escondida ou "reduzir movimento": não anima. */
const canAnimate = (): boolean => !globalThis.document?.hidden && !prefersReducedMotion()

export const useSuperBurstStore = create<SuperBurstState>((set, get) => ({
  bursts: [],
  play: (messageId, emoji) => {
    if (get().bursts.length >= MAX_SUPER_BURSTS || !canAnimate()) return
    set((s) => ({ bursts: [...s.bursts, { id: nextId++, messageId, emoji }] }))
  },
  finish: (id) => set((s) => ({ bursts: s.bursts.filter((b) => b.id !== id) }))
}))
