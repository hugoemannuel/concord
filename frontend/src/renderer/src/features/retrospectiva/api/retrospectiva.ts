import { request } from '../../../shared/api/client'

/** Backend: internal/retrospectiva (ADR 0125). Bloco nulo = não há tela para ele. */
export interface RetroWindow {
  open: boolean
  year: number
  /** Ainda não abriu para todos, mas quem é do time já pode conferir. */
  preview: boolean
}

export type RankMetric = 'messages' | 'voice' | 'reactions'

export interface RetroStory {
  person: { name: string; avatar_url: string | null }
  days: {
    /** Datas "AAAA-MM-DD", em Brasília. */
    since: string
    until: string
    total: number
    active: string[]
    /** A conta chegou dentro do ano. */
    newcomer: boolean
  }
  messages: {
    total: number
    busiest_day: { date: string; count: number } | null
    place: { channel: string; server: string; count: number } | null
  } | null
  hours: { favorite: number; counts: number[] } | null
  voice: {
    seconds: number
    longest_seconds: number
    people: number
    companion: { name: string; avatar_url: string | null; seconds: number } | null
  } | null
  /** recent: só as das duas últimas semanas (é o que a telemetria guarda). */
  lives: { seconds: number; recent: number } | null
  reactions: { given: number; received: number; favorite: { emoji: string; count: number } | null } | null
  badges: { count: number; rarest: { category: string; tier: number; name: string; rarity: string } } | null
  level: number
  friends: number
  /** Pontos dos presentes de Natal (o raro vale 3 e o dourado, 10). */
  gifts: number
  ranks: { metric: RankMetric; percent: number }[]
  title: { key: string; name: string; reason: string }
}

export type RetroReport = RetroWindow & Partial<RetroStory>

const PATH = '/retrospectiva'

export function fetchRetroWindow(): Promise<RetroWindow> {
  return request<RetroWindow>(`${PATH}/janela`)
}

export function fetchRetro(): Promise<RetroReport> {
  return request<RetroReport>(PATH)
}
