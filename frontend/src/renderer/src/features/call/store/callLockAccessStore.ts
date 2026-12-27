import { create } from 'zustand'

interface CallLockAccessState {
  callId: string | null
  serverId: string | null
  canLock: boolean
  /** Incrementado quando as permissões do servidor da call mudam (rebusca can_lock). */
  version: number
  set: (callId: string, serverId: string | null, canLock: boolean) => void
  invalidate: (serverId: string) => void
  clear: () => void
}

/**
 * Permissão de trancar/destrancar e responder pedidos da call ativa quando o
 * servidor dela não está aberto no `useServerStore` (ex.: visita ou outro servidor).
 */
export const useCallLockAccessStore = create<CallLockAccessState>((set) => ({
  callId: null,
  serverId: null,
  canLock: false,
  version: 0,
  set: (callId, serverId, canLock) => set({ callId, serverId, canLock }),
  invalidate: (serverId) =>
    set((s) => (s.serverId === serverId ? { version: s.version + 1 } : s)),
  clear: () => set({ callId: null, serverId: null, canLock: false })
}))
