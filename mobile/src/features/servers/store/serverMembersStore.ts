import { create } from 'zustand'
import { getServerDetail, type ServerMember } from '../api/members'

/** Os membros de cada servidor cujo chat foi aberto: nomes das menções e as sugestões do "@". */
interface ServerMembersState {
  byServer: Record<string, ServerMember[]>
  load: (serverId: string) => Promise<void>
  /** Mudou algo de um membro (apelido): troca só os campos que vieram. */
  patchMember: (serverId: string, userId: string, patch: Partial<ServerMember>) => void
  /** Expulso ou banido: sai da lista. */
  removeMember: (serverId: string, userId: string) => void
  reset: () => void
}

export const useServerMembersStore = create<ServerMembersState>()((set) => ({
  byServer: {},
  load: async (serverId) => {
    try {
      const { members } = await getServerDetail(serverId)
      set((s) => ({ byServer: { ...s.byServer, [serverId]: members ?? [] } }))
    } catch {
      // Sem os membros, a menção mostra o @nick como veio e o "@" não sugere ninguém.
    }
  },
  patchMember: (serverId, userId, patch) =>
    set((s) => {
      const list = s.byServer[serverId]
      if (!list) return s
      return { byServer: { ...s.byServer, [serverId]: list.map((m) => (m.user_id === userId ? { ...m, ...patch } : m)) } }
    }),
  removeMember: (serverId, userId) =>
    set((s) => {
      const list = s.byServer[serverId]
      if (!list) return s
      return { byServer: { ...s.byServer, [serverId]: list.filter((m) => m.user_id !== userId) } }
    }),
  reset: () => set({ byServer: {} })
}))
