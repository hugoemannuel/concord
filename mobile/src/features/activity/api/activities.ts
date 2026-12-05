import { request } from '../../../shared/api/client'

/** Jogo (e, no campo `listening`, a música) de cada id que posso ver; quem não aparece não tem. */
export function fetchActivities(userIds: string[]): Promise<Record<string, unknown>> {
  const unique = Array.from(new Set(userIds.filter(Boolean)))
  if (unique.length === 0) return Promise.resolve({})
  return request<Record<string, unknown>>(`/presence/activities?ids=${encodeURIComponent(unique.join(','))}`)
}
