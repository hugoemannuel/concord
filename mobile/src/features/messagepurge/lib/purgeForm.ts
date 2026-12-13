// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/lib/purgeForm.ts): mantenha os dois iguais.
import type { PurgeProgress, PurgeTarget } from '../api/messagePurge'
import { isScopeComplete, type PurgeScope, type PurgeWhere } from './purgeScope'

// Estado da janela de limpeza (regras sem React, para testar).

export interface PurgeFormState {
  scope: PurgeScope
  password: string
  confirmed: boolean
  /** null = contando. */
  count: number | null
}

export type PurgeView = 'loading' | 'form' | 'progress'

export const INITIAL_FORM: PurgeFormState = {
  scope: { where: 'all', since: 'all' },
  password: '',
  confirmed: false,
  count: null
}

export const canSubmit = (s: PurgeFormState, busy: boolean): boolean =>
  !busy && isScopeComplete(s.scope) && (s.count ?? 0) > 0 && s.password.length > 0 && s.confirmed

/** Trocar "onde" limpa o alvo (um servidor não vale como DM). */
export const selectWhere = (scope: PurgeScope, where: PurgeWhere): PurgeScope => ({ where, since: scope.since })

export const initialView = (p: PurgeProgress): PurgeView => (p.remaining > 0 ? 'progress' : 'form')

export const targetLabel = (t: PurgeTarget): string => (t.left ? `${t.name} · você saiu` : t.name)
