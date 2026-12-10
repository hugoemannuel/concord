import { request } from '../../../shared/api/client'
import { parseXpEventView, type XpEventView } from '../lib/xpEvents'

/** O evento de XP valendo agora e o próximo. */
export async function fetchXpEvents(): Promise<XpEventView> {
  return parseXpEventView(await request<unknown>('/xp-events/active'))
}
