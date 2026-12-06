import { create } from 'zustand'
import type { CallUser } from '../lib/callTypes'
import { useCallSessionStore } from './callSessionStore'

/** O canal trancado em que tentei entrar (o pedido é por ele). */
export interface KnockTarget {
  channelId: string
  serverId: string
  name: string
  /** A call do canal, depois que o pedido saiu. */
  callId?: string
}

/**
 * Sala trancada: o meu pedido para entrar (quem bate) e os pedidos que chegam na call em que estou (quem abre).
 * Store própria: a sessão e os participantes não sabem disso.
 */
interface KnockState {
  mine: { target: KnockTarget; status: 'offer' | 'waiting' } | null
  requests: CallUser[]
  offer: (target: KnockTarget) => void
  waiting: (callId: string) => void
  clearMine: () => void
  addRequest: (user: CallUser) => void
  removeRequest: (userId: string) => void
}

export const useKnockStore = create<KnockState>()((set) => ({
  mine: null,
  requests: [],
  offer: (target) => set({ mine: { target, status: 'offer' } }),
  waiting: (callId) => set((s) => (s.mine ? { mine: { target: { ...s.mine.target, callId }, status: 'waiting' } } : s)),
  clearMine: () => set({ mine: null }),
  addRequest: (user) => set((s) => (s.requests.some((r) => r.id === user.id) ? s : { requests: [...s.requests, user] })),
  removeRequest: (userId) => set((s) => ({ requests: s.requests.filter((r) => r.id !== userId) }))
}))

// Saí da call (ou troquei): os pedidos dela não são mais comigo.
useCallSessionStore.subscribe(({ callId }, prev) => {
  if (callId !== prev.callId && useKnockStore.getState().requests.length > 0) useKnockStore.setState({ requests: [] })
})
