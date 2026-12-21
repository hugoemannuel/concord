import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { useUnreadStore } from '../../chat/store/unreadStore'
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
  /** Apagado ou sem acesso: sai da lista e leva a não lida, senão o servidor ficaria aceso. */
  remove: (id: string, serverId?: string) => void
  reset: () => void
}

type Known = Pick<TopicsState, 'byId' | 'gone'>

/** A resposta pode ter saído do servidor antes da última mensagem: a atividade nunca anda para trás. */
const latest = (a: string, b: string | undefined): string => (b && Date.parse(b) > Date.parse(a) ? b : a)

/** Guarda os que chegaram. Os eventos não dizem se eu sigo o tópico: o que já se sabia continua valendo. */
function withTopics(s: Known, topics: Topic[]): Known {
  const byId = { ...s.byId }
  const gone = { ...s.gone }
  for (const topic of topics) {
    const known = s.byId[topic.id]
    byId[topic.id] = { ...topic, joined: topic.joined ?? known?.joined, last_activity_at: latest(topic.last_activity_at, known?.last_activity_at) }
    delete gone[topic.id]
  }
  return { byId, gone }
}

const hasUnread = (id: string): boolean => (useUnreadStore.getState().byChannel[id] ?? 0) > 0

/**
 * A lista de ativos que chegou no lugar da que havia. Ficam os que mudaram depois do pedido (a resposta não sabe
 * deles) e os que têm não lida, mesmo arquivados: sem eles a bolinha do servidor não teria onde ser apagada.
 */
function withServerList(s: Known, asked: Known, serverId: string, list: Topic[]): Known {
  const changed = (id: string): boolean => s.byId[id] !== asked.byId[id]
  const kept = Object.entries(s.byId).filter(([id, t]) => t.server_id !== serverId || changed(id) || hasUnread(id))
  // Apagado com o pedido no ar: a resposta ainda o traz.
  const deleted = (id: string): boolean => Boolean(s.gone[id]) && !asked.gone[id]
  const byId = Object.fromEntries(kept)
  const news = list.filter((t) => !deleted(t.id)).map((t) => (changed(t.id) && byId[t.id] ? { ...byId[t.id], joined: byId[t.id].joined ?? t.joined } : t))
  return withTopics({ byId, gone: s.gone }, news)
}

/** Muda ao sair da conta: resposta pedida antes não vale mais. */
let session = 0
/** O último pedido de cada servidor: só a resposta dele vale. */
const lastAsk = new Map<string, number>()

const isMissing = (err: unknown): boolean => err instanceof ApiError && err.status === 404

export const useTopicsStore = create<TopicsState>()((set, get) => ({
  byId: {},
  gone: {},
  loadServer: async (serverId) => {
    const mine = session
    const ask = (lastAsk.get(serverId) ?? 0) + 1
    lastAsk.set(serverId, ask)
    const asked = get()
    try {
      const topics = await listServerTopics(serverId)
      if (mine !== session || lastAsk.get(serverId) !== ask) return
      set((s) => withServerList(s, asked, serverId, topics))
      // Ficou só pela não lida: arquivou, foi apagado ou perdi o acesso? Só o servidor sabe.
      const listed = new Set(topics.map((t) => t.id))
      const doubtful = Object.values(get().byId).filter((t) => t.server_id === serverId && !listed.has(t.id) && hasUnread(t.id))
      await Promise.all(doubtful.map((t) => get().fetchTopic(t.id)))
    } catch {
      // sem rede ou sem acesso: fica o que já havia
    }
  },
  fetchTopic: async (id) => {
    const mine = session
    const wasGone = get().gone[id]
    try {
      const topic = await getTopic(id)
      const deletedMeanwhile = get().gone[id] && !wasGone
      if (mine === session && !deletedMeanwhile) get().put(topic)
    } catch (err) {
      if (mine === session && isMissing(err)) get().remove(id)
    }
  },
  put: (topic) => set((s) => withTopics(s, [topic])),
  remove: (id, serverId) => {
    useUnreadStore.getState().clearChannel(id, serverId ?? get().byId[id]?.server_id)
    set((s) => {
      const { [id]: _removed, ...byId } = s.byId
      return { byId, gone: { ...s.gone, [id]: true } }
    })
  },
  reset: () => {
    session++
    set({ byId: {}, gone: {} })
  }
}))
