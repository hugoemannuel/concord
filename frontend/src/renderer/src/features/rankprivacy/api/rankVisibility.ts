import { request } from '../../../shared/api/client'

/** Se a própria pessoa aparece com nome e foto nos ranks (backend: internal/rankprivacy). */
export interface RankVisibility {
  show: boolean
}

export function fetchRankVisibility(): Promise<RankVisibility> {
  return request<RankVisibility>('/users/me/rank-visibility')
}

export function setRankVisibility(show: boolean): Promise<RankVisibility> {
  return request<RankVisibility>('/users/me/rank-visibility', { method: 'PUT', body: JSON.stringify({ show }) })
}
