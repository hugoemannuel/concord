import type { ReactionSummary } from '../api/messages'

// Reações de uma mensagem: pôr, tirar e saber se já reagi (idempotentes). Cada
// pessoa tem uma reação por emoji, normal ou super (ADR 0113): a contagem é uma
// só, e super_user_ids diz quem, dentre user_ids, mandou como super.

export type ReactionForm = 'normal' | 'super'

/** O que a pessoa pediu: uma forma, ou pôr/tirar (o clique no chip). */
export type ReactionWant = ReactionForm | 'toggle'

/** Como reagi com este emoji (null = não reagi). */
export function myReactionForm(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string
): ReactionForm | null {
  const mine = reactions?.find((r) => r.emoji === emoji && r.user_ids.includes(userId))
  if (!mine) return null
  return mine.super_user_ids?.includes(userId) ? 'super' : 'normal'
}

/** "3 reações", ou "3 reações, 1 super". */
export function reactionCountText(count: number, supers: number): string {
  const total = `${count} ${count === 1 ? 'reação' : 'reações'}`
  return supers > 0 ? `${total}, ${supers} super` : total
}

/** Pedir a forma que já tenho tira a reação; a outra forma troca. */
export function nextReactionForm(
  current: ReactionForm | null,
  want: ReactionWant
): ReactionForm | null {
  if (want === 'toggle') return current ? null : 'normal'
  return want === current ? null : want
}

/** A super reação desta pessoa é nova? (a repetida do WS não anima de novo) */
export function startsSuper(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string
): boolean {
  return myReactionForm(reactions, emoji, userId) !== 'super'
}

export function hasUserReacted(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string
): boolean {
  return Boolean(userId) && myReactionForm(reactions, emoji, userId) !== null
}

/** A reação com estas pessoas; sem nenhuma super, o campo nem aparece. */
function summary(emoji: string, userIds: string[], superIds: string[]): ReactionSummary {
  return {
    emoji,
    count: userIds.length,
    user_ids: userIds,
    ...(superIds.length > 0 ? { super_user_ids: superIds } : {})
  }
}

const without = (ids: string[] | undefined, id: string): string[] =>
  (ids ?? []).filter((x) => x !== id)

/** Põe a reação, ou troca a forma da que a pessoa já tem. */
export function applyReactionAdd(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string,
  isSuper = false
): ReactionSummary[] {
  const current = reactions ?? []
  if (myReactionForm(current, emoji, userId) === (isSuper ? 'super' : 'normal')) return current
  const mine = isSuper ? [userId] : []
  const existing = current.find((r) => r.emoji === emoji)
  if (!existing) return [...current, summary(emoji, [userId], mine)]
  const userIds = existing.user_ids.includes(userId)
    ? existing.user_ids
    : [...existing.user_ids, userId]
  const next = summary(emoji, userIds, [...without(existing.super_user_ids, userId), ...mine])
  return current.map((r) => (r === existing ? next : r))
}

export function applyReactionRemove(
  reactions: ReactionSummary[] | undefined,
  emoji: string,
  userId: string
): ReactionSummary[] {
  const current = reactions ?? []
  const existing = current.find((r) => r.emoji === emoji)
  if (!existing?.user_ids.includes(userId)) return current
  const userIds = without(existing.user_ids, userId)
  if (userIds.length === 0) return current.filter((r) => r !== existing)
  const next = summary(emoji, userIds, without(existing.super_user_ids, userId))
  return current.map((r) => (r === existing ? next : r))
}
