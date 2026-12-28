import { create } from 'zustand'
import type { CallStateResponse } from '../api/calls'
import { applyListEvent, callsByChannel, type ServerCalls } from '../lib/voiceList'

/** Os canais de voz com gente do servidor aberto (a lista de canais e o "quem está aqui" antes de entrar). */
interface VoiceListState {
  serverId: string | null
  calls: ServerCalls
  /** A lista lida do servidor substitui a de antes. */
  replace: (serverId: string, states: CallStateResponse[]) => void
  apply: (event: { type: string; payload: unknown }) => void
  /** Outro servidor aberto: a lista do anterior não vale. */
  open: (serverId: string | null) => void
}

export const useVoiceListStore = create<VoiceListState>()((set) => ({
  serverId: null,
  calls: {},
  replace: (serverId, states) => set((s) => (s.serverId === serverId ? { calls: callsByChannel(states) } : s)),
  apply: (event) =>
    set((s) => {
      const calls = applyListEvent(s.calls, event)
      return calls === s.calls ? s : { calls }
    }),
  open: (serverId) => set((s) => (s.serverId === serverId ? s : { serverId, calls: {} }))
}))
