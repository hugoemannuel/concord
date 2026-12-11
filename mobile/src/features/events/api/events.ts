import { request } from '../../../shared/api/client'
import { API_BASE_URL } from '../../../shared/lib/config'
import type { Recurrence } from '../lib/eventText'

// Eventos do servidor (backend/internal/event). No app: ver, responder e ver quem vai; criar e editar ficam no desktop.

export interface ServerEvent {
  id: string
  server_id: string
  title: string
  description: string
  banner_id: string | null
  starts_at: string
  /** A ocorrência atual (a que vale para presença e avisos). */
  next_start_at: string
  duration_minutes: number
  game_name: string | null
  /** A sala da ocorrência em andamento; null fora do horário do evento. */
  voice_channel_id: string | null
  recurrence: Recurrence
  going_count: number
  /** true = vou, false = não vou, null = sem resposta. */
  my_rsvp: boolean | null
}

export interface EventGoing {
  user_id: string
  username: string
  display_name: string
}

const base = (serverId: string): string => `/servers/${encodeURIComponent(serverId)}/events`
const one = (serverId: string, eventId: string): string => `${base(serverId)}/${encodeURIComponent(eventId)}`

export const fetchEvents = (serverId: string): Promise<ServerEvent[]> => request<ServerEvent[]>(base(serverId))

/** true = vou, false = não vou, null = tira a resposta. */
export const sendRsvp = (serverId: string, eventId: string, going: boolean | null): Promise<void> =>
  going === null
    ? request<void>(`${one(serverId, eventId)}/rsvp`, { method: 'DELETE' })
    : request<void>(`${one(serverId, eventId)}/rsvp`, { method: 'PUT', body: JSON.stringify({ going }) })

export const fetchGoing = (serverId: string, eventId: string): Promise<EventGoing[]> => request<EventGoing[]>(`${one(serverId, eventId)}/rsvps`)

export const eventBannerUrl = (bannerId: string, mediaToken: string): string =>
  `${API_BASE_URL}/event-banners/${encodeURIComponent(bannerId)}?token=${encodeURIComponent(mediaToken)}`
