import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { cancelEvent, createEvent, fetchEvents, sendRsvp, updateEvent, type EventInput, type ServerEvent } from '../api/events'
import { applyRsvp, removeEvent, setGoingCount, upsertEvent } from '../lib/eventList'

// Eventos dos servidores já abertos no app. Lista sempre na ordem da ocorrência mais próxima, como o backend manda.

interface WsPayload {
  server_id?: string
  event_id?: string
  going_count?: number
}

interface EventsState {
  byServer: Record<string, ServerEvent[]>
  load: (serverId: string) => Promise<void>
  create: (serverId: string, input: EventInput) => Promise<ServerEvent>
  update: (serverId: string, eventId: string, input: EventInput) => Promise<ServerEvent>
  cancel: (serverId: string, eventId: string) => Promise<void>
  /** Otimista; se o servidor recusar, volta como estava e lança. */
  respond: (serverId: string, eventId: string, going: boolean | null) => Promise<void>
  applyWsEvent: (event: WsEvent) => void
}

export const useEventsStore = create<EventsState>()((set, get) => {
  const edit = (serverId: string, change: (list: ServerEvent[]) => ServerEvent[]): void =>
    set((s) => (s.byServer[serverId] ? { byServer: { ...s.byServer, [serverId]: change(s.byServer[serverId]) } } : s))

  const handlers: Record<string, (p: WsPayload & Partial<ServerEvent>) => void> = {
    'event:create': (p) => edit(p.server_id ?? '', (l) => upsertEvent(l, p as ServerEvent)),
    'event:update': (p) => {
      if (p.server_id && get().byServer[p.server_id]) void get().load(p.server_id).catch(() => undefined)
    },
    'event:delete': (p) => edit(p.server_id ?? '', (l) => removeEvent(l, p.event_id ?? '')),
    'event:rsvp': (p) => {
      if (p.event_id && typeof p.going_count === 'number') edit(p.server_id ?? '', (l) => setGoingCount(l, p.event_id!, p.going_count!))
    }
  }

  return {
    byServer: {},
    load: async (serverId) => {
      const events = await fetchEvents(serverId)
      set((s) => ({ byServer: { ...s.byServer, [serverId]: events } }))
    },
    create: async (serverId, input) => {
      const created = await createEvent(serverId, input)
      edit(serverId, (l) => upsertEvent(l, created))
      return created
    },

    update: async (serverId, eventId, input) => {
      const updated = await updateEvent(serverId, eventId, input)
      edit(serverId, (l) => upsertEvent(l, updated))
      return updated
    },

    cancel: async (serverId, eventId) => {
      await cancelEvent(serverId, eventId)
      edit(serverId, (l) => removeEvent(l, eventId))
    },

    respond: async (serverId, eventId, going) => {
      const before = get().byServer[serverId] ?? []
      edit(serverId, (l) => applyRsvp(l, eventId, going))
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
