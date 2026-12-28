// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/store/joinRequestsStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import {
  approveJoinRequest,
  declineJoinRequest,
  fetchPendingRequests,
  type PendingJoinRequest
} from '../api/joinRequests'

/** Pedidos de entrada pendentes por servidor (só os que a administração abriu). */
interface JoinRequestsState {
  pending: Record<string, PendingJoinRequest[]>
  load: (serverId: string) => Promise<void>
  approve: (serverId: string, requestId: string) => Promise<void>
  decline: (serverId: string, requestId: string) => Promise<void>
  reset: () => void
}

export const useJoinRequestsStore = create<JoinRequestsState>((set) => {
  const drop = (serverId: string, requestId: string): void =>
    set((s) => ({
      pending: { ...s.pending, [serverId]: (s.pending[serverId] ?? []).filter((r) => r.id !== requestId) }
    }))
  return {
    pending: {},
    reset: () => set({ pending: {} }),
    load: async (serverId) => {
      const list = await fetchPendingRequests(serverId)
      set((s) => ({ pending: { ...s.pending, [serverId]: list } }))
    },
    approve: async (serverId, requestId) => {
      await approveJoinRequest(serverId, requestId)
      drop(serverId, requestId)
    },
    decline: async (serverId, requestId) => {
      await declineJoinRequest(serverId, requestId)
      drop(serverId, requestId)
    }
  }
})
