import type { AnnouncementContext } from './types'

const NOTHING: AnnouncementContext = { retrospectivaOpen: false }

/**
 * O primeiro anúncio da lista (na ordem) que ainda não foi visto e cuja condição vale agora, ou null. Um fora da
 * condição não trava os seguintes e continua pendente.
 */
export function nextAnnouncement<T extends { id: string; available?: (ctx: AnnouncementContext) => boolean }>(
  list: readonly T[],
  seen: readonly string[],
  ctx: AnnouncementContext = NOTHING
): T | null {
  return list.find((a) => !seen.includes(a.id) && (a.available?.(ctx) ?? true)) ?? null
}
