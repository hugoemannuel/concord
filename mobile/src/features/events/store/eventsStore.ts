import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { fetchEvents, sendRsvp, type ServerEvent } from '../api/events'

// Eventos dos servidores já abertos no app. Lista sempre na ordem da ocorrência mais próxima, como o backend manda.

interface WsPayload {
  server_id?: string
  event_id?: string
  going_count?: number
}

interface EventsState {
  byServer: Record<string, ServerEvent[]>
  load: (serverId: string) => Promise<void>
  /** Otimista; se o servidor recusar, volta como estava e lança. */
  respond: (serverId: string, eventId: string, going: boolean | null) => Promise<void>
  applyWsEvent: (event: WsEvent) => void
}

const byNextStart = (a: ServerEvent, b: ServerEvent): number => Date.parse(a.next_start_at) - Date.parse(b.next_start_at) || a.id.localeCompare(b.id)

const mapEvent = (list: ServerEvent[], id: string, change: (e: ServerEvent) => ServerEvent): ServerEvent[] => list.map((e) => (e.id === id ? change(e) : e))

function withRsvp(e: ServerEvent, going: boolean | null): ServerEvent {
  const delta = (going === true ? 1 : 0) - (e.my_rsvp === true ? 1 : 0)
  return { ...e, my_rsvp: going, going_count: Math.max(0, e.going_count + delta) }
}

export const useEventsStore = create<EventsState>()((set, get) => {
  const edit = (serverId: string, change: (list: ServerEvent[]) => ServerEvent[]): void =>
    set((s) => (s.byServer[serverId] ? { byServer: { ...s.byServer, [serverId]: change(s.byServer[serverId]) } } : s))

  const handlers: Record<string, (p: WsPayload & Partial<ServerEvent>) => void> = {
    'event:create': (p) => edit(p.server_id ?? '', (l) => [...l.filter((e) => e.id !== p.id), p as ServerEvent].sort(byNextStart)),
    'event:update': (p) => {
      if (p.server_id && get().byServer[p.server_id]) void get().load(p.server_id).catch(() => undefined)
    },
    'event:delete': (p) => edit(p.server_id ?? '', (l) => l.filter((e) => e.id !== p.event_id)),
    'event:rsvp': (p) => {
      if (p.event_id && typeof p.going_count === 'number') edit(p.server_id ?? '', (l) => mapEvent(l, p.event_id!, (e) => ({ ...e, going_count: p.going_count! })))
    }
  }

  return {
    byServer: {},
    load: async (serverId) => {
      const events = await fetchEvents(serverId)
      set((s) => ({ byServer: { ...s.byServer, [serverId]: events } }))
    },
    respond: async (serverId, eventId, going) => {
      const before = get().byServer[serverId] ?? []
      edit(serverId, (l) => mapEvent(l, eventId, (e) => withRsvp(e, going)))
      try {
        await sendRsvp(serverId, eventId, going)
      } catch (err) {
        edit(serverId, () => before)
        throw err
      }
    },
    applyWsEvent: (event) => handlers[event.type]?.((event.payload ?? {}) as WsPayload & Partial<ServerEvent>)
  }
})
