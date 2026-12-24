import { AppState } from 'react-native'
import { create } from 'zustand'

// Porte do desktop (features/chat/store/superBurstStore): as animações de super reação em cena. Só entra o que
// acontece ao vivo (o meu toque e o evento do servidor); abrir a conversa depois não passa por aqui.

/** Quantas estouram ao mesmo tempo; as que passam disso só acendem o chip. */
export const MAX_SUPER_BURSTS = 6

export interface SuperBurst {
  id: number
  messageId: string
  emoji: string
  /** O meio do chip na janela; ausente até ele se medir. */
  origin?: { x: number; y: number }
}

interface SuperBurstState {
  bursts: SuperBurst[]
  play: (messageId: string, emoji: string) => void
  /** O chip do emoji disse onde está: a animação nasce dali. */
  place: (id: number, origin: { x: number; y: number }) => void
  finish: (id: number) => void
}

let nextId = 1

export const useSuperBurstStore = create<SuperBurstState>()((set, get) => ({
  bursts: [],
  play: (messageId, emoji) => {
    if (get().bursts.length >= MAX_SUPER_BURSTS || AppState.currentState === 'background') return
    set((s) => ({ bursts: [...s.bursts, { id: nextId++, messageId, emoji }] }))
  },
  place: (id, origin) => set((s) => ({ bursts: s.bursts.map((b) => (b.id === id ? { ...b, origin } : b)) })),
  finish: (id) => set((s) => ({ bursts: s.bursts.filter((b) => b.id !== id) }))
}))
