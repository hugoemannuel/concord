import type { Announcement, AnnouncementContext } from './types'

const ALWAYS: AnnouncementContext = { apoioOpen: false, natalOn: false }

type Rules = Pick<Announcement, 'id' | 'available' | 'news'>

/**
 * A conta foi criada no dia da novidade (meia-noite de Brasília) ou depois?
 * Sem a data da conta, ou ilegível, a comparação com NaN dá false: mostra.
 */
const bornWithIt = (news: string | undefined, accountCreatedAt = ''): boolean =>
  news !== undefined && Date.parse(accountCreatedAt) >= Date.parse(`${news}T00:00:00-03:00`)

/**
 * O primeiro anúncio da lista (na ordem) que ainda não foi visto, que é
 * novidade para esta conta e cuja condição vale agora, ou null. Um anúncio fora
 * da condição não trava os seguintes e continua pendente para quando ela valer.
 */
export function nextAnnouncement<T extends Rules>(
  list: readonly T[],
  seen: readonly string[],
  ctx: AnnouncementContext = ALWAYS
): T | null {
  const pending = (a: T): boolean => !seen.includes(a.id) && !bornWithIt(a.news, ctx.accountCreatedAt)
  return list.find((a) => pending(a) && (a.available?.(ctx) ?? true)) ?? null
}
