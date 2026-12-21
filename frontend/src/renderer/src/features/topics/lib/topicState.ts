// O estado dos tópicos conhecidos pelo app. Puro, sem React nem store.
import { AGE_GATE_EVENT } from '../../agegate/lib/ageGate'
import type { Topic } from '../api/topics'

export type TopicMap = Record<string, Topic>

/**
 * Arquivado agora: fechado à mão ou parado além do prazo. O servidor não avisa
 * quando o prazo vence (é conta, ver ADR 0115), então o app refaz a conta.
 */
export function isArchived(topic: Topic, now: number): boolean {
  if (topic.archived) return true
  return Date.parse(topic.last_activity_at) + topic.auto_archive_minutes * 60_000 < now
}

/** Só os campos de tópico: um post da lista do fórum traz junto prévia, autor e imagem. */
const asTopic = (t: Topic): Topic => ({
  id: t.id,
  server_id: t.server_id,
  parent_id: t.parent_id,
  name: t.name,
  owner_id: t.owner_id,
  source_message_id: t.source_message_id,
  auto_archive_minutes: t.auto_archive_minutes,
  archived: t.archived,
  locked: t.locked,
  pinned: t.pinned,
  message_count: t.message_count,
  member_count: t.member_count,
  tag_ids: t.tag_ids,
  last_activity_at: t.last_activity_at,
  created_at: t.created_at,
  joined: t.joined
})

/** Põe por cima os que chegaram; o `joined` só muda quando vem na resposta. */
export function mergeTopics(all: TopicMap, incoming: Topic[]): TopicMap {
  const next = { ...all }
  for (const topic of incoming) {
    next[topic.id] = { ...asTopic(topic), joined: topic.joined ?? all[topic.id]?.joined }
  }
  return next
}

export function forgetTopics(all: TopicMap, ids: string[]): TopicMap {
  const known = ids.filter((id) => id in all)
  if (known.length === 0) return all
  const next = { ...all }
  for (const id of known) delete next[id]
  return next
}

export function topicsOfServer(all: TopicMap, serverId: string): Topic[] {
  return Object.values(all).filter((topic) => topic.server_id === serverId)
}

/** Os que o app acha ativos no servidor agora. */
export const activeTopicIds = (all: TopicMap, serverId: string, now: number): string[] =>
  topicsOfServer(all, serverId)
    .filter((topic) => !isArchived(topic, now))
    .map((topic) => topic.id)

export const byActivity = (a: Topic, b: Topic): number =>
  Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at)

/** O evento diz que as permissões deste servidor mudaram? (canal que aparece traz os tópicos dele) */
export const permissionsChanged = (
  event: { type: string; payload?: unknown },
  serverId: string
): boolean =>
  // Confirmar a idade (ou desfazer) abre e fecha os canais 18+ de todos os servidores.
  event.type === AGE_GATE_EVENT ||
  (event.type === 'server:permissions:invalidate' &&
    (event.payload as { server_id?: string } | null)?.server_id === serverId)

/** Há não lida ou menção na sala deste tópico? */
export function roomHasNews(
  counts: { unreadByRoom: Record<string, number>; mentionsByRoom: Record<string, number> },
  topicId: string
): boolean {
  const room = `channel:${topicId}`
  return (counts.unreadByRoom[room] ?? 0) + (counts.mentionsByRoom[room] ?? 0) > 0
}

/** Algum tópico do canal tem não lida ou menção? */
export function topicNews(
  all: TopicMap,
  parentId: string,
  counts: { unreadByRoom: Record<string, number>; mentionsByRoom: Record<string, number> }
): boolean {
  return Object.values(all).some(
    (topic) => topic.parent_id === parentId && roomHasNews(counts, topic.id)
  )
}

/** Quantos tópicos por canal a barra lateral mostra antes do "mais". */
export const SIDEBAR_TOPICS = 6

export interface SidebarTopicsInput {
  parentId: string
  /** Fórum: só os posts que a pessoa segue (o resto está na lista de posts). */
  forum: boolean
  now: number
  activeId?: string
  hasNews: (topicId: string) => boolean
  limit?: number
}

/**
 * Os tópicos embaixo do canal na barra lateral. O que está aberto e os que têm
 * não lida aparecem sempre, mesmo além do limite.
 */
export function sidebarTopics(
  all: TopicMap,
  input: SidebarTopicsInput
): { shown: Topic[]; hidden: number } {
  const { parentId, forum, now, activeId, hasNews, limit = SIDEBAR_TOPICS } = input
  const always = (topic: Topic): boolean => topic.id === activeId || hasNews(topic.id)
  const listed = (topic: Topic): boolean => !isArchived(topic, now) && (!forum || topic.joined === true)
  const mine = Object.values(all)
    .filter((topic) => topic.parent_id === parentId && (always(topic) || listed(topic)))
    .sort(byActivity)
  const shown = mine.filter((topic, i) => i < limit || always(topic))
  return { shown, hidden: mine.length - shown.length }
}
