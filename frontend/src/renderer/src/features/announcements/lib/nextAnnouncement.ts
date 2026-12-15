import type { AnnouncementContext } from './types'

const ALWAYS: AnnouncementContext = { apoioOpen: false, natalOn: false }

/**
 * O primeiro anúncio da lista (na ordem) que ainda não foi visto e cuja
 * condição vale agora, ou null. Um anúncio fora da condição não trava os
 * seguintes e continua pendente para quando ela valer.
 */
export function nextAnnouncement<T extends { id: string; available?: (ctx: AnnouncementContext) => boolean }>(
  list: readonly T[],
  seen: readonly string[],
  ctx: AnnouncementContext = ALWAYS
): T | null {
  return list.find((a) => !seen.includes(a.id) && (a.available?.(ctx) ?? true)) ?? null
}
