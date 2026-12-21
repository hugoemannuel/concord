import { isChosenStatus, type ChosenStatus } from '../../friends/lib/presenceStatus'

/** O meu status num `presence:update`; null = outro evento ou outra pessoa. */
export function myStatusIn(event: { type: string; payload: unknown }, myId: string): ChosenStatus | null {
  if (event.type !== 'presence:update') return null
  const payload = event.payload as { user_id?: string; status?: unknown } | null
  if (payload?.user_id !== myId) return null
  return isChosenStatus(payload.status) ? payload.status : null
}
