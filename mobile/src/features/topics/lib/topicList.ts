import type { Topic } from '../api/topics'

/** Arquivado agora: fechado, ou parado há mais que o prazo dele (o servidor não avisa quando o prazo vence). Post fixado só arquiva se for fechado. */
export function isArchivedNow(topic: Pick<Topic, 'archived' | 'pinned' | 'last_activity_at' | 'auto_archive_minutes'>, now: number): boolean {
  if (topic.archived || topic.pinned) return topic.archived
  return now - Date.parse(topic.last_activity_at) > topic.auto_archive_minutes * 60_000
}

const byActivity = (a: Topic, b: Topic): number => Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at)

/** Junta as listas sem repetir (vale a cópia com a atividade mais nova; no empate, a que vem depois), da atividade mais nova para a mais velha. */
export function mergeTopics(current: Topic[], incoming: Topic[]): Topic[] {
  const byId = new Map(current.map((t) => [t.id, t]))
  for (const t of incoming) {
    const known = byId.get(t.id)
    if (!known || byActivity(t, known) <= 0) byId.set(t.id, t)
  }
  return [...byId.values()].sort(byActivity)
}

/** Quantos tópicos cada canal mostra na lista de canais antes do "Mais tópicos". */
export const SIDEBAR_TOPICS = 5

export interface SidebarTopics {
  shown: Topic[]
  hidden: Topic[]
}

/** Os que sobem para o topo: com mensagem não lida e, depois, os que eu sigo. */
const weight = (topic: Topic, unread: Record<string, number>): number => (unread[topic.id] ? 2 : 0) + (topic.joined ? 1 : 0)

/**
 * Os tópicos de um canal na lista de canais: os ativos e os que têm mensagem não lida. De um fórum, só os posts que
 * eu sigo ou em que me marcaram (os outros estão na tela dele).
 */
export function sidebarTopics(topics: Record<string, Topic>, channel: { id: string; type: string }, unread: Record<string, number>, now: number): SidebarTopics {
  if (channel.type === 'voice') return { shown: [], hidden: [] }
  const onlyMine = channel.type === 'forum'
  const visible = Object.values(topics)
    .filter((t) => t.parent_id === channel.id && (!onlyMine || t.joined || unread[t.id]))
    .filter((t) => unread[t.id] || !isArchivedNow(t, now))
    .sort((a, b) => weight(b, unread) - weight(a, unread) || byActivity(a, b))
  return { shown: visible.slice(0, SIDEBAR_TOPICS), hidden: visible.slice(SIDEBAR_TOPICS) }
}
