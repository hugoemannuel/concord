import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { AVISO_UPDATE, fetchAvisos, type Aviso } from '../api/avisos'

interface AvisosState {
  /** Os avisos no ar, do mais antigo ao mais novo. */
  list: Aviso[]
  /** É do time tech: pode enviar. */
  canManage: boolean
  loaded: boolean
  load: () => Promise<void>
  handleWsEvent: (e: WsEvent) => void
  reset: () => void
}

const INITIAL = { list: [], canManage: false, loaded: false }

export const useAvisosStore = create<AvisosState>()((set) => ({
  ...INITIAL,

  load: async () => {
    try {
      const view = await fetchAvisos()
      set({ list: view.announcements, canManage: view.can_manage, loaded: true })
    } catch {
      // Sem rede ou servidor antigo: fica com o que tinha.
    }
  },

  handleWsEvent: (e) => {
    if (e.type !== AVISO_UPDATE) return
    const payload = e.payload as { announcements?: Aviso[] } | null
    set({ list: payload?.announcements ?? [] })
  },

  reset: () => set(INITIAL)
}))
