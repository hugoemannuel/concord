import { create } from 'zustand'
import type { CallUser } from '../lib/callTypes'

/** Chamada de DM ou de grupo tocando para mim (com o app aberto ou aberta pelo toque no push). */
export interface IncomingCall {
  callId: string
  conversationId: string | null
  initiator: CallUser
  /** O grupo que está ligando (ausente na DM). */
  group?: { name: string; iconUrl: string | null }
}

interface IncomingCallState {
  call: IncomingCall | null
  ring: (call: IncomingCall) => void
  clear: () => void
}

export const useIncomingCallStore = create<IncomingCallState>()((set) => ({
  call: null,
  ring: (call) => set({ call }),
  clear: () => set({ call: null })
}))
