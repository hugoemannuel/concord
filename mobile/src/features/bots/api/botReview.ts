import { request } from '../../../shared/api/client'
import { keepWithId } from '../../../shared/lib/listGuards'
import type { Bot } from './bots'

// A vitrine de bots vista pelo time (backend/internal/botapp).

/** Quem pediu para entrar na vitrine e espera o time. */
export async function listPendingBots(): Promise<Bot[]> {
  return keepWithId<Bot>(await request<unknown>('/bots/directory/pending'), 'id', 'bots-pending')
}

export function reviewListing(botId: string, status: 'approved' | 'rejected', note: string): Promise<Bot> {
  return request<Bot>(`/bots/${encodeURIComponent(botId)}/listing/review`, { method: 'PATCH', body: JSON.stringify({ status, note }) })
}
