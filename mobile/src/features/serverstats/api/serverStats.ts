// Cópia do desktop (frontend/src/renderer/src/features/serverstats/api/serverStats.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/** Um número do período; `previous` é o do período anterior (null: não dá para comparar). */
export interface StatTotal {
  value: number
  previous: number | null
}

export interface StatDay {
  /** AAAA-MM-DD, no horário de Brasília. */
  day: string
  messages: number
  active: number
  joins: number
  /** null antes de `since`. */
  leaves: number | null
  voice_seconds: number | null
}

export interface StatChannel {
  id: string
  name: string
  type: string
  people: number
  messages: number
  voice_seconds: number
}

export interface StatNewcomers {
  from: string
  to: string
  joined: number
  /** De 10 em 10, para não dizer se uma pessoa em particular voltou. */
  returned_pct: number
}

/** GET /servers/:id/stats (backend/internal/serverstats): só totais, nunca de quem. */
export interface ServerStats {
  days: number
  from: string
  to: string
  /** Desde quando voz e saídas contam neste servidor. */
  since: string
  /** Com menos gente que isto, o canal ou o horário não vem. */
  min_people: number
  members: StatTotal
  joins: StatTotal
  leaves: StatTotal
  messages: StatTotal
  /** Pessoas ativas por dia, em média. */
  active: StatTotal
  voice_seconds: StatTotal
  series: StatDay[]
  channels: StatChannel[]
  /** 24 posições: pessoas ativas em cada hora, em média por dia. */
  hours: (number | null)[]
  newcomers: StatNewcomers | null
}

export const fetchServerStats = (serverId: string, days: number): Promise<ServerStats> =>
  request<ServerStats>(`/servers/${serverId}/stats?days=${days}`)
