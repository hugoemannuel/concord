import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { fetchActiveXpEvent } from '../api/xpEvents'
import { parseXpEventView, startToastText, xpEventKey, type XpEvent } from '../lib/xpEvents'

/** Aviso do servidor quando um evento de XP começa ou acaba (`{ active }`). */
export const XP_EVENT_WS = 'xp:event'

/** Quanto tempo o aviso de início fica na tela. */
const TOAST_MS = 8000

interface XpEventState {
  /** O evento de XP valendo (null = nenhum). Eventos futuros não chegam aqui. */
  active: XpEvent | null
  /** Busca o ativo (conexão aberta ou reaberta); não avisa. */
  load: () => Promise<void>
  handleWsEvent: (event: WsEvent) => void
}

export const useXpEventStore = create<XpEventState>()((set, get) => ({
  active: null,

  load: async () => {
    try {
      set({ active: await fetchActiveXpEvent() })
    } catch (err) {
      console.error('[xpEventStore] load failed:', err)
    }
  },

  handleWsEvent: (event) => {
    if (event.type !== XP_EVENT_WS) return
    const active = parseXpEventView(event.payload)
    const isNew = active !== null && xpEventKey(active) !== xpEventKey(get().active)
    set({ active })
    if (isNew) showToast.info(startToastText(active), TOAST_MS)
  }
}))
