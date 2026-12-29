import { create } from 'zustand'
import type { GuestPass } from '../api/guestInvites'
import { removeVisit, upsertVisit } from '../lib/guestVisits'

/**
 * As visitas de quem tem conta: os acessos de visitante ativos (um por
 * servidor), cada um um item do trilho. Vem de /guest/passes e se atualiza
 * pelos eventos guest:pass e guest:ended.
 */
interface GuestVisitsState {
  visits: GuestPass[]
  /** Já leu a lista do servidor (antes disso, /visitas/<id> espera em vez de sair). */
  loaded: boolean
  /** Servidores em que acabei de virar membro (a lista de servidores ainda pode não ter chegado). */
  joined: string[]
  set: (visits: GuestPass[]) => void
  upsert: (pass: GuestPass) => void
  remove: (serverId: string) => void
  /** Virei membro: a visita sai do trilho e /visitas/<servidor> leva ao servidor. */
  becameMember: (serverId: string) => void
  reset: () => void
}

const EMPTY = { visits: [], loaded: false, joined: [] }

const without = (ids: string[], serverId: string): string[] => ids.filter((id) => id !== serverId)

export const useGuestVisitsStore = create<GuestVisitsState>()((set) => ({
  ...EMPTY,
  set: (visits) => set({ visits, loaded: true }),
  // Convidado de novo depois de sair do servidor: volta a ser visita.
  upsert: (pass) => set((s) => ({ visits: upsertVisit(s.visits, pass), joined: without(s.joined, pass.server_id) })),
  remove: (serverId) => set((s) => ({ visits: removeVisit(s.visits, serverId) })),
  becameMember: (serverId) => set((s) => ({ visits: removeVisit(s.visits, serverId), joined: [...without(s.joined, serverId), serverId] })),
  reset: () => set(EMPTY)
}))
