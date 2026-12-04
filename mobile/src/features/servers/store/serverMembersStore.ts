import { create } from 'zustand'
import { getServerDetail, type ServerMember } from '../api/members'

/** Os membros de cada servidor cujo chat foi aberto: nomes das menções e as sugestões do "@". */
interface ServerMembersState {
  byServer: Record<string, ServerMember[]>
  load: (serverId: string) => Promise<void>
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
  reset: () => set({ byServer: {} })
}))
