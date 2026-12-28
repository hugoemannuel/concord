import { create } from 'zustand'
import type { ServerLook } from '../lib/visibleLook'

// Qual cartão de servidor está aberto (tag, menu do servidor, rank). Um por vez.
interface ServerCardState {
  serverId: string | null
  /** O nome e a imagem que o rank mostrou de quem foi aberto por ele. */
  listed: ServerLook | null
  open: (serverId: string, listed?: ServerLook) => void
  close: () => void
}

export const useServerCardStore = create<ServerCardState>()((set) => ({
  serverId: null,
  listed: null,
  open: (serverId, listed) => set({ serverId, listed: listed ?? null }),
  close: () => set({ serverId: null, listed: null })
}))
