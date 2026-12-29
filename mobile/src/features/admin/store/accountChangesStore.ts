import { create } from 'zustand'
import type { UserRow } from '../api/admin'
import { rowAfterAction, type UserActionKind } from '../lib/userActions'
import { rowAfterEdit } from '../lib/userModeration'

/** O que o detalhe fez numa conta: uma ação ou uma edição (com o que mudou na linha). */
export type AccountChange = { id: string; kind: UserActionKind } | { id: string; patch: Partial<UserRow> }

interface AccountChangesState {
  /** A última mudança feita numa conta; a busca, que está embaixo do detalhe, corrige a linha sem buscar de novo. */
  last: AccountChange | null
  report: (id: string, kind: UserActionKind) => void
  reportEdit: (id: string, patch: Partial<UserRow>) => void
}

export const useAccountChangesStore = create<AccountChangesState>()((set) => ({
  last: null,
  report: (id, kind) => set({ last: { id, kind } }),
  reportEdit: (id, patch) => set({ last: { id, patch } })
}))

/** A linha da busca depois da mudança; a de outra conta fica como está. */
export function rowAfterChange(row: UserRow, change: AccountChange): UserRow {
  if (row.id !== change.id) return row
  return 'kind' in change ? rowAfterAction(row, change.kind) : rowAfterEdit(row, change.patch)
}
