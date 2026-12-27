import { request } from '../../../shared/api/client'
import type { ServerArt } from '../../serverprofile/api/serverProfile'

/**
 * Uma linha do rank de servidores (backend: internal/serverranking). Servidor
 * oculto visto por quem não é membro vem com hidden e sem server_id, nome, ícone e banner.
 */
export interface ServerRankingEntry {
  position: number
  server_id: string
  name: string
  icon_url: string | null
  hidden: boolean
  is_member: boolean
  member_count: number
  level: number
  xp: number
  /** Só vem se o servidor escolheu um (e se eu posso ver: perfil privado, só membro). */
  banner?: ServerArt | null
}

/** A posição de um servidor de que eu sou membro. */
export interface MyServerRank {
  server_id: string
  name: string
  icon_url: string | null
  position: number
  level: number
  xp: number
}

export interface ServerRanking {
  entries: ServerRankingEntry[]
  mine: MyServerRank[]
}

export function fetchServerRanking(limit = 100): Promise<ServerRanking> {
  return request<ServerRanking>(`/server-ranking?limit=${limit}`)
}
