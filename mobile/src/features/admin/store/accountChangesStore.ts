import { create } from 'zustand'
import type { UserActionKind } from '../lib/userActions'

interface AccountChangesState {
  /** A última ação feita numa conta; a busca, que está embaixo do detalhe, corrige a linha sem buscar de novo. */
  last: { id: string; kind: UserActionKind } | null
  report: (id: string, kind: UserActionKind) => void
}

export const useAccountChangesStore = create<AccountChangesState>()((set) => ({
  last: null,
  report: (id, kind) => set({ last: { id, kind } })
}))
