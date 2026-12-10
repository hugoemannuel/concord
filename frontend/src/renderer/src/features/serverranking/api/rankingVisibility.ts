import { request } from '../../../shared/api/client'

/** Se o servidor mostra nome e ícone no rank global (backend: internal/serverranking). */
export interface RankingVisibility {
  show: boolean
}

export function fetchRankingVisibility(serverId: string): Promise<RankingVisibility> {
  return request<RankingVisibility>(`/servers/${serverId}/ranking-visibility`)
}

export function setRankingVisibility(serverId: string, show: boolean): Promise<RankingVisibility> {
  return request<RankingVisibility>(`/servers/${serverId}/ranking-visibility`, {
    method: 'PUT',
    body: JSON.stringify({ show })
  })
}
