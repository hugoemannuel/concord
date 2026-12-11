import { ApiError } from '../../../shared/api/client'
import type { ReactionSummary } from '../api/messages'

// Cópia adaptada de applyReactionAdd/Remove do desktop (features/chat/lib/emotes): somar e tirar são idempotentes,
// então o app aplica na hora do toque e o evento do servidor que chega depois não muda nada.

export function applyReactionAdd(reactions: ReactionSummary[] | null | undefined, emoji: string, userId: string): ReactionSummary[] {
  const current = reactions ?? []
  const idx = current.findIndex((r) => r.emoji === emoji)
  if (idx === -1) return [...current, { emoji, count: 1, user_ids: [userId] }]
  const existing = current[idx]
  if (existing.user_ids.includes(userId)) return current
  const user_ids = [...existing.user_ids, userId]
  return current.map((r, i) => (i === idx ? { ...r, user_ids, count: user_ids.length } : r))
}

export function applyReactionRemove(reactions: ReactionSummary[] | null | undefined, emoji: string, userId: string): ReactionSummary[] {
  const current = reactions ?? []
  const idx = current.findIndex((r) => r.emoji === emoji)
  if (idx === -1 || !current[idx].user_ids.includes(userId)) return current
  const user_ids = current[idx].user_ids.filter((id) => id !== userId)
  if (user_ids.length === 0) return current.filter((_, i) => i !== idx)
  return current.map((r, i) => (i === idx ? { ...r, user_ids, count: user_ids.length } : r))
}

export function hasReacted(reactions: ReactionSummary[] | null | undefined, emoji: string, userId: string | undefined): boolean {
  if (!userId) return false
  return Boolean(reactions?.some((r) => r.emoji === emoji && r.user_ids.includes(userId)))
}

/** Quantos emojis diferentes uma mensagem aceita (o mesmo do servidor e do Discord). */
export const MAX_DISTINCT_REACTIONS = 20

/** Aviso quando a mensagem já tem reações diferentes demais (texto do desktop). */
export const REACTION_LIMIT_TEXT = 'Sua reação não foi adicionada porque esta mensagem já tem reações demais.'

/** Emoji que já está na mensagem sempre pode (pôr ou tirar o meu); um novo só abaixo de 20 diferentes. */
export function canAddReaction(reactions: ReactionSummary[] | null | undefined, emoji: string): boolean {
  if (reactions?.some((r) => r.emoji === emoji)) return true
  return new Set((reactions ?? []).map((r) => r.emoji)).size < MAX_DISTINCT_REACTIONS
}

/** O servidor recusou porque a mensagem já tem reações diferentes demais (409). */
export function isReactionLimitError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 409 && err.code === 'too_many_reactions'
}
