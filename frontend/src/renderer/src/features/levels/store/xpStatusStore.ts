import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { parseXpPauseReason, type XpPauseReason } from '../lib/xpPause'

interface XpStatusState {
  /** Motivo de pausa vindo do servidor por call (ausente = ganhando). */
  pausedByCall: Record<string, XpPauseReason>
  handleWsEvent: (event: WsEvent) => void
  /** Limpa o aviso só se ainda for o motivo dado (ex.: voltou a falar no AFK). */
  clearReason: (callId: string, reason: XpPauseReason) => void
  clearCall: (callId: string) => void
  reset: () => void
}

/**
 * O backend manda `voice:xp_status` a cada tick (10 s) enquanto a pessoa está
 * pausada e um último com `earning: true` ao voltar a ganhar. Sem batimento por
 * tanto tempo (queda de conexão), o aviso de pausa é descartado.
 */
export const XP_STATUS_EXPIRE_MS = 25_000

const expireTimers = new Map<string, ReturnType<typeof setTimeout>>()

function clearExpireTimer(callId: string): void {
  const timer = expireTimers.get(callId)
  if (timer) clearTimeout(timer)
  expireTimers.delete(callId)
}

export const useXpStatusStore = create<XpStatusState>()((set, get) => {
  const dropCall = (callId: string): void => {
    clearExpireTimer(callId)
    set((state) => {
      if (!(callId in state.pausedByCall)) return {}
      const pausedByCall = { ...state.pausedByCall }
      delete pausedByCall[callId]
      return { pausedByCall }
    })
  }

  return {
    pausedByCall: {},

    handleWsEvent: (event) => {
      if (event.type !== 'voice:xp_status') return
      const p = event.payload as { call_id?: string; earning?: boolean; reason?: unknown } | null
      if (!p?.call_id || typeof p.earning !== 'boolean') return
      if (p.earning) {
        dropCall(p.call_id)
        return
      }
      const callId = p.call_id
      const reason = parseXpPauseReason(p.reason) ?? 'no_listeners'
      set((state) => ({ pausedByCall: { ...state.pausedByCall, [callId]: reason } }))
      clearExpireTimer(callId)
      expireTimers.set(
        callId,
        setTimeout(() => dropCall(callId), XP_STATUS_EXPIRE_MS)
      )
    },

    clearReason: (callId, reason) => {
      if (get().pausedByCall[callId] !== reason) return
      dropCall(callId)
    },

    clearCall: (callId) => {
      dropCall(callId)
    },

    reset: () => {
      expireTimers.forEach((timer) => clearTimeout(timer))
      expireTimers.clear()
      set({ pausedByCall: {} })
    }
  }
})
