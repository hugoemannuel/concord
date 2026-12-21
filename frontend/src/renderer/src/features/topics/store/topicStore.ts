import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { getTopic, listServerTopics, type Topic } from '../api/topics'
import { isTopicGone } from '../lib/topicRules'
import { activeTopicIds, forgetTopics, mergeTopics, topicsOfServer, type TopicMap } from '../lib/topicState'

// Os tópicos que o app conhece: os ativos do servidor aberto, os que chegam
// pelos eventos e os abertos por link. As mensagens deles ficam no chatStore,
// na sala channel:<id do tópico>, como as de qualquer canal.

interface TopicState {
  byId: TopicMap
  /**
   * Relê os ativos do servidor. O que o app achava ativo e não veio foi apagado,
   * arquivado ou saiu do meu alcance: é esquecido. Os que `inUse` diz estar em uso
   * são relidos um a um antes. Devolve os que o servidor disse que não existem mais.
   */
  loadServer: (serverId: string, inUse?: (topicId: string) => boolean) => Promise<string[]>
  /** Busca de novo cada um; esquece e devolve os que não existem mais (sem rede, ficam). */
  reread: (ids: string[]) => Promise<string[]>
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

  loadServer: async (serverId, inUse = () => false) => {
    const sameSession = sessionGuard()
    const seq = (loadSeq.get(serverId) ?? 0) + 1
    loadSeq.set(serverId, seq)
    // Só o que já se conhecia ao pedir: tópico criado enquanto a resposta vem não some.
    const before = activeTopicIds(get().byId, serverId, Date.now())
    try {
      const { topics } = await listServerTopics(serverId)
      if (!sameSession() || loadSeq.get(serverId) !== seq) return []
      const listed = new Set(topics.map((topic) => topic.id))
      const missing = before.filter((id) => !listed.has(id))
      const idle = missing.filter((id) => !inUse(id))
      set((s) => ({ byId: mergeTopics(forgetTopics(s.byId, idle), topics) }))
      return await get().reread(missing.filter(inUse))
    } catch (err) {
      console.error('[topicStore] loadServer failed:', err)
      return []
    }
  },

  reread: async (ids) => {
    const gone = await Promise.all(
      ids.map((id) => get().load(id).then(() => [], (err) => (isTopicGone(err) ? [id] : [])))
    )
    get().forget(gone.flat())
    return gone.flat()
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

  reset: () => set({ byId: {} })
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
