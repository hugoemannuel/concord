import { create } from 'zustand'
import { listServerRoles } from '../api/roles'
import type { Role } from '../lib/permissions'

/**
 * Os cargos (com as permissões) de cada servidor cujo chat foi aberto: com eles o app calcula o que a pessoa
 * pode no canal (reagir, fixar, apagar dos outros). Recarrega quando o servidor avisa que as permissões mudaram.
 */
interface ServerRolesState {
  byServer: Record<string, Role[]>
  load: (serverId: string) => Promise<void>
  /** A lista nova depois de criar, editar, apagar ou reordenar (ver lib/roleActions). */
  setRoles: (serverId: string, roles: Role[]) => void
  reset: () => void
}

export const useServerRolesStore = create<ServerRolesState>()((set) => ({
  byServer: {},
  load: async (serverId) => {
    try {
      const roles = await listServerRoles(serverId)
      set((s) => ({ byServer: { ...s.byServer, [serverId]: roles ?? [] } }))
    } catch {
      // Sem os cargos, o chat mostra só as ações da própria mensagem; o servidor decide o resto.
    }
  },
  setRoles: (serverId, roles) => set((s) => ({ byServer: { ...s.byServer, [serverId]: roles } })),
  reset: () => set({ byServer: {} })
}))
