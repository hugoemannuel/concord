import { ApiError } from '../../../shared/api/client'
import type { ReactionSummary } from '../api/messages'

// Cópia adaptada do desktop (features/chat/lib/reactions): somar e tirar são idempotentes, então o app aplica na hora
// do toque e o evento do servidor que chega depois não muda nada. Cada pessoa tem uma reação por emoji, normal ou super
// (ADR 0113): a contagem é uma só, e super_user_ids diz quem, dentre user_ids, mandou como super.

type Reactions = ReactionSummary[] | null | undefined

export function hasReacted(reactions: Reactions, emoji: string, userId: string | undefined): boolean {
  if (!userId) return false
  return Boolean(reactions?.some((r) => r.emoji === emoji && r.user_ids.includes(userId)))
}

/** A pessoa mandou este emoji como super reação? */
export function hasSuperReacted(reactions: Reactions, emoji: string, userId: string): boolean {
  return Boolean(reactions?.some((r) => r.emoji === emoji && r.super_user_ids?.includes(userId)))
}

/** Uma reação normal ou super. */
export type ReactionForm = 'normal' | 'super'
/** O que a pessoa pediu: uma forma (no seletor) ou só pôr e tirar (no chip). */
export type ReactionWant = ReactionForm | 'toggle'

/** Como a pessoa reagiu com este emoji (null = não reagiu). */
export function myReactionForm(reactions: Reactions, emoji: string, userId: string): ReactionForm | null {
  if (!hasReacted(reactions, emoji, userId)) return null
  return hasSuperReacted(reactions, emoji, userId) ? 'super' : 'normal'
}

/** Pedir a forma que já tenho tira a reação; a outra forma troca. */
export function nextReactionForm(current: ReactionForm | null, want: ReactionWant): ReactionForm | null {
  if (want === 'toggle') return current ? null : 'normal'
  return want === current ? null : want
}

/** A super reação desta pessoa é nova? (a repetida do servidor não anima de novo) */
export const startsSuper = (reactions: Reactions, emoji: string, userId: string): boolean => myReactionForm(reactions, emoji, userId) !== 'super'

/** A reação com estas pessoas; sem nenhuma super, o campo nem aparece. */
const summary = (emoji: string, userIds: string[], superIds: string[]): ReactionSummary => ({
  emoji,
  count: userIds.length,
  user_ids: userIds,
  ...(superIds.length > 0 ? { super_user_ids: superIds } : {})
})

const without = (ids: string[] | undefined, id: string): string[] => (ids ?? []).filter((x) => x !== id)

/** Põe a reação, ou troca a forma (normal/super) da que a pessoa já tem. */
export function applyReactionAdd(reactions: Reactions, emoji: string, userId: string, isSuper = false): ReactionSummary[] {
  const current = reactions ?? []
  const existing = current.find((r) => r.emoji === emoji)
  const mine = isSuper ? [userId] : []
  if (!existing) return [...current, summary(emoji, [userId], mine)]
  const joined = existing.user_ids.includes(userId)
  if (joined && hasSuperReacted(current, emoji, userId) === isSuper) return current
  const next = summary(emoji, joined ? existing.user_ids : [...existing.user_ids, userId], [...without(existing.super_user_ids, userId), ...mine])
  return current.map((r) => (r === existing ? next : r))
}

export function applyReactionRemove(reactions: Reactions, emoji: string, userId: string): ReactionSummary[] {
  const current = reactions ?? []
  const existing = current.find((r) => r.emoji === emoji)
  if (!existing?.user_ids.includes(userId)) return current
  const userIds = without(existing.user_ids, userId)
  if (userIds.length === 0) return current.filter((r) => r !== existing)
  const next = summary(emoji, userIds, without(existing.super_user_ids, userId))
  return current.map((r) => (r === existing ? next : r))
}

/** "3 reações", ou "3 reações, 1 super" (texto do desktop). */
export function reactionCountText(count: number, supers: number): string {
  const total = `${count} ${count === 1 ? 'reação' : 'reações'}`
  return supers > 0 ? `${total}, ${supers} super` : total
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
