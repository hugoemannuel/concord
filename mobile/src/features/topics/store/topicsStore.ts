import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { getTopic, listServerTopics, type Topic } from '../api/topics'

interface TopicsState {
  /** Os tópicos conhecidos: os ativos de cada servidor e os que foram abertos. */
  byId: Record<string, Topic>
  /** Apagados (ou que eu não vejo mais): a tela aberta avisa. */
  gone: Record<string, true>
  loadServer: (serverId: string) => Promise<void>
  /** Busca um tópico que não veio na lista (arquivado, post que eu não sigo). */
  fetchTopic: (id: string) => Promise<void>
  put: (topic: Topic) => void
  remove: (id: string) => void
  reset: () => void
}

const isMissing = (err: unknown): boolean => err instanceof ApiError && err.status === 404

export const useTopicsStore = create<TopicsState>()((set, get) => ({
  byId: {},
  gone: {},
  loadServer: async (serverId) => {
    try {
      const topics = await listServerTopics(serverId)
      set((s) => {
        const others = Object.entries(s.byId).filter(([, t]) => t.server_id !== serverId)
        return { byId: { ...Object.fromEntries(others), ...Object.fromEntries(topics.map((t) => [t.id, t])) } }
      })
    } catch {
      // sem rede ou sem acesso: fica o que já havia
    }
  },
  fetchTopic: async (id) => {
    try {
      get().put(await getTopic(id))
    } catch (err) {
      if (isMissing(err)) get().remove(id)
    }
  },
  // Os eventos não dizem se eu sigo o tópico: o que já se sabia continua valendo.
  put: (topic) => set((s) => ({ byId: { ...s.byId, [topic.id]: { ...topic, joined: topic.joined ?? s.byId[topic.id]?.joined } } })),
  remove: (id) =>
    set((s) => {
      const { [id]: _removed, ...byId } = s.byId
      return { byId, gone: { ...s.gone, [id]: true } }
    }),
  reset: () => set({ byId: {}, gone: {} })
}))
