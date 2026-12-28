// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/reviewActions.ts): mantenha os dois iguais.
import type { Plugin } from '../api/plugins'
import type { ReviewDecision } from '../api/review'

export interface ReviewAction {
  id: 'approve' | 'reject' | 'remove' | 'restore'
  label: string
  /** O motivo: obrigatório ao tirar da vitrine ou do ar (o autor lê). */
  note: 'required' | 'none'
  decision: Pick<ReviewDecision, 'status' | 'version'>
}

const REMOVE: ReviewAction = { id: 'remove', label: 'Tirar do ar', note: 'required', decision: { status: 'removed' } }

/** O que o time pode decidir agora (as mesmas transições do backend, decision.go). */
export function reviewActions(p: Pick<Plugin, 'status' | 'source' | 'review_version'>): ReviewAction[] {
  if (p.status === 'removed') {
    const status = p.source === 'hosted' ? 'draft' : 'approved'
    return [{ id: 'restore', label: 'Voltar ao ar', note: 'none', decision: { status } }]
  }
  const version = p.review_version ?? undefined
  const waiting = p.review_version !== null || p.status === 'pending'
  if (waiting) {
    return [
      { id: 'approve', label: 'Aprovar', note: 'none', decision: { status: 'approved', version } },
      { id: 'reject', label: 'Recusar', note: 'required', decision: { status: 'rejected', version } },
      REMOVE
    ]
  }
  if (p.status === 'approved') {
    return [{ id: 'reject', label: 'Tirar da vitrine', note: 'required', decision: { status: 'rejected' } }, REMOVE]
  }
  return [REMOVE]
}
