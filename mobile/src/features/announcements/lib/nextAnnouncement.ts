import type { Announcement, AnnouncementContext } from './types'

const NOTHING: AnnouncementContext = { natalOn: false, apoioOpen: false, retrospectivaOpen: false }

/**
 * Para conta criada no dia da novidade ou depois, ela já fazia parte do app. O dia vira à meia-noite de Brasília
 * (UTC-3, sem horário de verão). Data ausente ou ilegível vira NaN, e a comparação dá false: não esconde.
 */
const bornWithIt = (news: string | undefined, accountCreatedAt: string | undefined): boolean =>
  Date.parse(accountCreatedAt ?? '') >= Date.parse(`${news}T00:00:00-03:00`)

/**
 * O primeiro anúncio da lista (na ordem) que ainda não foi visto, que é novidade para esta conta e cuja condição vale
 * agora, ou null. Um fora da condição não trava os seguintes e continua pendente.
 */
export function nextAnnouncement<T extends Pick<Announcement, 'id' | 'available' | 'news' | 'ownSeen'>>(
  list: readonly T[],
  seen: readonly string[],
  ctx: AnnouncementContext = NOTHING
): T | null {
  return list.find((a) => (a.ownSeen || !seen.includes(a.id)) && !bornWithIt(a.news, ctx.accountCreatedAt) && (a.available?.(ctx) ?? true)) ?? null
}
