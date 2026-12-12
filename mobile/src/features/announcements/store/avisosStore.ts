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

// Uma resposta do GET que saiu antes de o WS trocar a lista (ou de sair da conta) chega velha:
// cada troca avança o contador e a resposta é descartada.
let revision = 0

export const useAvisosStore = create<AvisosState>()((set) => ({
  list: [],

  load: async () => {
    const before = revision
    try {
      const list = await fetchAvisos()
      if (before === revision) set({ list })
    } catch {
      // Sem rede ou servidor antigo: fica com o que tinha.
    }
  },

  handleWsEvent: (e) => {
    if (e.type !== AVISO_UPDATE) return
    revision++
    const payload = e.payload as { announcements?: Aviso[] } | null
    set({ list: payload?.announcements ?? [] })
  },

  reset: () => {
    revision++
    set({ list: [] })
  }
}))
