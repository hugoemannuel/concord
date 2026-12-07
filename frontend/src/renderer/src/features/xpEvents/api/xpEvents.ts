import { request } from '../../../shared/api/client'
import { parseXpEventView, type XpEvent } from '../lib/xpEvents'

/** O evento de XP valendo agora (null = nenhum). */
export async function fetchActiveXpEvent(): Promise<XpEvent | null> {
  return parseXpEventView(await request<unknown>('/xp-events/active'))
}
