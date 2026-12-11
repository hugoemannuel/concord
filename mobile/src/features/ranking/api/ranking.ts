import { request } from '../../../shared/api/client'
import type { CosmeticLook } from '../../../shared/lib/cosmetics'
import type { NameStyle } from '../../profile/lib/nameStyle'

/** Uma linha do ranking global (backend: internal/level/ranking.go). */
export interface RankingEntry extends CosmeticLook {
  position: number
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  name_style: NameStyle
  level: number
  xp: number
  /** Desligou "Aparecer nos ranks": vem sem id, nome e foto (Pessoa oculta). */
  hidden?: boolean
}

/** A posição de quem pediu, mesmo fora do top. */
export interface MyRank {
  position: number
  level: number
  xp: number
}

export interface Ranking {
  entries: RankingEntry[]
  /** Nulo para quem ainda não tem XP: não há posição a mostrar. */
  me: MyRank | null
}

export function fetchRanking(limit = 100): Promise<Ranking> {
  return request<Ranking>(`/levels/ranking?limit=${limit}`)
}
