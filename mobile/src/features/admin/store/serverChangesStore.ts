import { create } from 'zustand'
import type { ServerRow } from '../api/admin'

interface ServerChange {
  id: string
  /** null: o servidor foi apagado. */
  patch: Partial<ServerRow> | null
}

interface ServerChangesState {
  /** A última mudança feita num servidor; a busca, que está embaixo do detalhe, corrige ou tira a linha sem buscar de novo. */
  last: ServerChange | null
  report: (id: string, patch: ServerChange['patch']) => void
}

export const useServerChangesStore = create<ServerChangesState>()((set) => ({
  last: null,
  report: (id, patch) => set({ last: { id, patch } })
}))
