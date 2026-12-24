import { create } from 'zustand'
import { withMemberProfile } from '../../memberProfiles/lib/memberProfile'
import { getServerDetail, type ServerMember } from '../api/members'

/** Os membros de cada servidor cujo chat foi aberto: nomes das menções e as sugestões do "@". */
interface ServerMembersState {
  byServer: Record<string, ServerMember[]>
  load: (serverId: string) => Promise<void>
  /** Mudou algo de um membro (apelido): troca só os campos que vieram. */
  patchMember: (serverId: string, userId: string, patch: Partial<ServerMember>) => void
  /** Entrou ou mudou (evento ao vivo): só nas listas já carregadas. */
  upsertMember: (serverId: string, member: ServerMember) => void
  /** Expulso ou banido: sai da lista. */
  removeMember: (serverId: string, userId: string) => void
  /** Perdeu o servidor: esquece a lista dele. */
  forget: (serverId: string) => void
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
  upsertMember: (serverId, incoming) =>
    set((s) => {
      const list = s.byServer[serverId]
      if (!list) return s
      // Sem o campo, a pessoa apagou o perfil deste servidor: não fica o de antes.
      const member = withMemberProfile({ ...incoming, member_profile: incoming.member_profile })
      const known = list.some((m) => m.user_id === member.user_id)
      return { byServer: { ...s.byServer, [serverId]: known ? list.map((m) => (m.user_id === member.user_id ? { ...m, ...member } : m)) : [...list, member] } }
    }),
  removeMember: (serverId, userId) =>
    set((s) => {
      const list = s.byServer[serverId]
      if (!list) return s
      return { byServer: { ...s.byServer, [serverId]: list.filter((m) => m.user_id !== userId) } }
    }),
  forget: (serverId) =>
    set((s) => {
      const { [serverId]: _gone, ...byServer } = s.byServer
      return { byServer }
    }),
  reset: () => set({ byServer: {} })
}))
