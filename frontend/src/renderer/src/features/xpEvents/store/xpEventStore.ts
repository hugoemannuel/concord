import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { fetchXpEvents } from '../api/xpEvents'
import { parseXpEventView, startToastText, xpEventKey, type XpEvent } from '../lib/xpEvents'

/** Aviso do servidor quando o evento de XP valendo ou o próximo muda (`{ active, next }`). */
export const XP_EVENT_WS = 'xp:event'

/** Quanto tempo o aviso de início fica na tela. */
const TOAST_MS = 8000

interface XpEventState {
  /** O evento de XP valendo (null = nenhum). */
  active: XpEvent | null
  /** O próximo evento (null = nenhum agendado); só ele, nunca a lista. */
  next: XpEvent | null
  /** Busca o ativo e o próximo (conexão aberta ou reaberta); não avisa. */
  load: () => Promise<void>
  handleWsEvent: (event: WsEvent) => void
}

export const useXpEventStore = create<XpEventState>()((set, get) => ({
  active: null,
  next: null,

  load: async () => {
    try {
      set(await fetchXpEvents())
    } catch (err) {
      console.error('[xpEventStore] load failed:', err)
    }
  },

  handleWsEvent: (event) => {
    if (event.type !== XP_EVENT_WS) return
    const view = parseXpEventView(event.payload)
    const { active } = view
    const isNew = active !== null && xpEventKey(active) !== xpEventKey(get().active)
    set(view)
    if (isNew) showToast.info(startToastText(active), TOAST_MS)
  }
}))
