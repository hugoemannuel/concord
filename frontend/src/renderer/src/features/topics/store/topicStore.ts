import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { getTopic, listServerTopics, type Topic } from '../api/topics'
import { forgetTopics, mergeTopics, topicsOfServer, type TopicMap } from '../lib/topicState'

// Os tópicos que o app conhece: os ativos do servidor aberto, os que chegam
// pelos eventos e os abertos por link. As mensagens deles ficam no chatStore,
// na sala channel:<id do tópico>, como as de qualquer canal.

interface TopicState {
  byId: TopicMap
  /** Servidor → os ids da última lista de ativos: quem sair dela foi apagado ou arquivado. */
  listed: Record<string, string[]>
  loadServer: (serverId: string) => Promise<void>
  /** Busca um tópico só (link, notificação, arquivado). O erro sobe para quem pediu. */
  load: (id: string) => Promise<Topic>
  receive: (...topics: Topic[]) => void
  /** Mensagem no tópico aberto: ele está ativo (com a sala aberta não vem topic:message). */
  touch: (id: string, at: string) => void
  forget: (ids: string[]) => void
  /** O canal foi apagado: os tópicos dele vão junto. Devolve quais eram. */
  forgetParent: (channelId: string) => string[]
  reset: () => void
}

const loadSeq = new Map<string, number>()

export const useTopicStore = create<TopicState>()((set, get) => ({
  byId: {},
  listed: {},

  loadServer: async (serverId) => {
    const sameSession = sessionGuard()
    const seq = (loadSeq.get(serverId) ?? 0) + 1
    loadSeq.set(serverId, seq)
    try {
      const { topics } = await listServerTopics(serverId)
      if (!sameSession() || loadSeq.get(serverId) !== seq) return
      const ids = topics.map((topic) => topic.id)
      const gone = (get().listed[serverId] ?? []).filter((id) => !ids.includes(id))
      set((s) => ({
        byId: mergeTopics(forgetTopics(s.byId, gone), topics),
        listed: { ...s.listed, [serverId]: ids }
      }))
    } catch (err) {
      console.error('[topicStore] loadServer failed:', err)
    }
  },

  load: async (id) => {
    const sameSession = sessionGuard()
    const topic = await getTopic(id)
    if (sameSession()) get().receive(topic)
    return topic
  },

  receive: (...topics) => set((s) => ({ byId: mergeTopics(s.byId, topics) })),
  touch: (id, at) => {
    const topic = get().byId[id]
    if (topic) get().receive({ ...topic, last_activity_at: at })
  },
  forget: (ids) => set((s) => ({ byId: forgetTopics(s.byId, ids) })),

  forgetParent: (channelId) => {
    const ids = Object.values(get().byId)
      .filter((topic) => topic.parent_id === channelId)
      .map((topic) => topic.id)
    get().forget(ids)
    return ids
  },

  reset: () => set({ byId: {}, listed: {} })
}))

/** O canal pai, quando o id é de um tópico conhecido; senão, o próprio id. */
export const parentOf = (channelId: string): string =>
  useTopicStore.getState().byId[channelId]?.parent_id ?? channelId

const ROOM = 'channel:'

/** A sala do canal pai, quando a sala é de um tópico (ajustes que valem do canal). */
export function channelOfRoom<R extends string | null>(room: R): R | string {
  return room?.startsWith(ROOM) ? ROOM + parentOf(room.slice(ROOM.length)) : room
}

/** O mesmo, para componente: muda quando o tópico passa a ser conhecido. */
export function useChannelRoom(room: string): string {
  const id = room.startsWith(ROOM) ? room.slice(ROOM.length) : null
  const parent = useTopicStore((s) => (id ? s.byId[id]?.parent_id : undefined))
  return parent ? ROOM + parent : room
}

/** Canais por servidor com os tópicos conhecidos junto ("Marcar como lido", limpeza de mensagens). */
export function channelsWithTopics(
  channelsByServer: Record<string, string[]>
): Record<string, string[]> {
  const { byId } = useTopicStore.getState()
  return Object.fromEntries(
    Object.entries(channelsByServer).map(([serverId, ids]) => [
      serverId,
      [...ids, ...topicsOfServer(byId, serverId).map((topic) => topic.id)]
    ])
  )
}
