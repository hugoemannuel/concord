import type { ReactionSummary } from '../api/messages'

// Reações de uma mensagem: pôr, tirar e saber se já reagi (idempotentes).

export function hasUserReacted(reactions: ReactionSummary[] | undefined, emoji: string, userId: string): boolean {
  if (!reactions || !userId) return false
  const found = reactions.find((r) => r.emoji === emoji)
  return Boolean(found && found.user_ids.includes(userId))
}

export function applyReactionAdd(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string
): ReactionSummary[] {
  const current = reactions ?? []
  const idx = current.findIndex((r) => r.emoji === emoji)
  if (idx === -1) {
    return [...current, { emoji, count: 1, user_ids: [userId] }]
  }
  const existing = current[idx]
  if (existing.user_ids.includes(userId)) {
    return current
  }
  const nextUserIds = [...existing.user_ids, userId]
  const next = [...current]
  next[idx] = {
    ...existing,
    count: nextUserIds.length,
    user_ids: nextUserIds
  }
  return next
}

export function applyReactionRemove(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string
): ReactionSummary[] {
  const current = reactions ?? []
  const idx = current.findIndex((r) => r.emoji === emoji)
  if (idx === -1) return current

  const existing = current[idx]
  if (!existing.user_ids.includes(userId)) return current

  const nextUserIds = existing.user_ids.filter((id) => id !== userId)
  if (nextUserIds.length === 0) {
    return current.filter((_, i) => i !== idx)
  }

  const next = [...current]
  next[idx] = {
    ...existing,
    count: nextUserIds.length,
    user_ids: nextUserIds
  }
  return next
}
