import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { AVISO_UPDATE, fetchAvisos, type Aviso } from '../api/avisos'

interface AvisosState {
  /** Os avisos no ar, do mais antigo ao mais novo. */
  list: Aviso[]
  load: () => Promise<void>
  handleWsEvent: (e: WsEvent) => void
  reset: () => void
}

export const useAvisosStore = create<AvisosState>()((set) => ({
  list: [],

  load: async () => {
    try {
      set({ list: await fetchAvisos() })
    } catch {
      // Sem rede ou servidor antigo: fica com o que tinha.
    }
  },

  handleWsEvent: (e) => {
    if (e.type !== AVISO_UPDATE) return
    const payload = e.payload as { announcements?: Aviso[] } | null
    set({ list: payload?.announcements ?? [] })
  },

  reset: () => set({ list: [] })
}))
