// Cópia do desktop (frontend/src/renderer/src/features/mcp/store/connectionsStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { serverErrorText } from '../../../shared/lib/serverErrorText'
import { showToast } from '../../../shared/store/toastStore'
import {
  deleteConnection,
  fetchConnections,
  type Connection,
  type ConnectionsView
} from '../api/connections'

interface ConnectionsState {
  status: 'loading' | 'ready' | 'error'
  mcpUrl: string
  connections: Connection[]
  /** Ao abrir a tela: começa do zero (a conta pode ser outra). */
  load: () => Promise<void>
  /** Ao voltar para o app, talvez depois de ligar uma IA: atualiza sem piscar. */
  refresh: () => Promise<void>
  disconnect: (id: string) => Promise<void>
}

const EMPTY = { mcpUrl: '', connections: [] }

const ready = (view: ConnectionsView): Partial<ConnectionsState> => ({
  status: 'ready',
  mcpUrl: view.mcp_url,
  connections: view.connections
})

const alreadyGone = (err: unknown): boolean => err instanceof ApiError && err.status === 404

/** O endereço do MCP e as IAs ligadas à conta. */
export const useConnectionsStore = create<ConnectionsState>()((set) => ({
  status: 'loading',
  ...EMPTY,

  load: async () => {
    set({ status: 'loading', ...EMPTY })
    try {
      set(ready(await fetchConnections()))
    } catch {
      set({ status: 'error' })
    }
  },

  refresh: async () => {
    try {
      set(ready(await fetchConnections()))
    } catch {
      // Sem rede: fica com o que tinha.
    }
  },

  disconnect: async (id) => {
    try {
      await deleteConnection(id)
    } catch (err) {
      if (!alreadyGone(err)) {
        showToast(serverErrorText(err, 'Não deu para desligar. Tente de novo.'), 'error')
        return
      }
    }
    set((s) => ({ connections: s.connections.filter((c) => c.id !== id) }))
  }
}))
