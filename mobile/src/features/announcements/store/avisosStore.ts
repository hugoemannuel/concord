import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { AVISO_UPDATE, fetchAvisos, type Aviso } from '../api/avisos'

interface AvisosState {
  /** Os avisos no ar, do mais antigo ao mais novo. */
  list: Aviso[]
  /** É do time tech: abre a área do time (quem barra é o servidor; a tela só esconde). */
  canManage: boolean
  load: () => Promise<void>
  handleWsEvent: (e: WsEvent) => void
  reset: () => void
}

// Uma resposta do GET que saiu antes de o WS trocar a lista (ou de sair da conta) chega velha:
// cada troca avança o contador e a resposta é descartada.
let listRevision = 0
let sessionRevision = 0

const INITIAL = { list: [], canManage: false }

export const useAvisosStore = create<AvisosState>()((set) => ({
  ...INITIAL,

  load: async () => {
    const [list, session] = [listRevision, sessionRevision]
    try {
      const view = await fetchAvisos()
      if (session !== sessionRevision) return
      set({ canManage: view.can_manage })
      if (list === listRevision) set({ list: view.announcements })
    } catch {
      // Sem rede ou servidor antigo: fica com o que tinha.
    }
  },

  handleWsEvent: (e) => {
    if (e.type !== AVISO_UPDATE) return
    listRevision++
    const payload = e.payload as { announcements?: Aviso[] } | null
    set({ list: payload?.announcements ?? [] })
  },

  reset: () => {
    sessionRevision++
    set(INITIAL)
  }
}))
