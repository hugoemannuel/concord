import type { WsEvent } from '../../../shared/api/ws'
import { foldSearchText } from '../../search/lib/messageSearch'
import type { Topic } from '../../topics/api/topics'
import type { Post, PostFilter, PostPage } from '../api/forum'

/** O que a tela do fórum mostra: os fixados no topo e os outros na ordem escolhida. */
export interface ForumPosts {
  pinned: Post[]
  posts: Post[]
}

/** Quantas respostas o post tem (a primeira mensagem não conta). */
export function repliesLabel(messageCount: number): string {
  const replies = messageCount - 1
  if (replies <= 0) return 'Sem respostas'
  return replies === 1 ? '1 resposta' : `${replies} respostas`
}

/** Junta a página seguinte; um post que subiu na ordem entre um pedido e outro não aparece duas vezes. */
export function joinPages(current: ForumPosts, next: PostPage): ForumPosts {
  const seen = new Set(current.posts.map((p) => p.id))
  return { ...current, posts: [...current.posts, ...next.posts.filter((p) => !seen.has(p.id))] }
}

const matches = (post: Topic, { tag, q }: PostFilter): boolean => (!tag || post.tag_ids.includes(tag)) && (!q || foldSearchText(post.name).includes(foldSearchText(q)))

const without = ({ pinned, posts }: ForumPosts, id: string): ForumPosts => ({ pinned: pinned.filter((p) => p.id !== id), posts: posts.filter((p) => p.id !== id) })

/** Põe o post no lugar dele: no topo se é fixado, senão na ordem da lista. */
function placed(page: ForumPosts, post: Post, sort: PostFilter['sort']): ForumPosts {
  const rest = without(page, post.id)
  if (post.pinned) return { ...rest, pinned: [post, ...rest.pinned] }
  const time = (p: Post): number => Date.parse(sort === 'created' ? p.created_at : p.last_activity_at)
  return { ...rest, posts: [post, ...rest.posts].sort((a, b) => time(b) - time(a)) }
}

interface ForumPayload {
  channel_id?: string
  parent_id?: string
  topic_id?: string
  topic?: Topic
  post?: Post
}

type Handler = (page: ForumPosts, payload: ForumPayload, channelId: string, filter: PostFilter) => ForumPosts | null

/** Post mudado (nome, etiquetas, fixado, contagem): o que só a lista sabe dele (autor, começo, imagem) fica. */
const changed: Handler = (page, { topic, parent_id }, channelId, filter) => {
  if (!topic || parent_id !== channelId) return null
  const known = [...page.pinned, ...page.posts].find((p) => p.id === topic.id)
  if (!known) return null
  return matches(topic, filter) ? placed(page, { ...known, ...topic, joined: topic.joined ?? known.joined }, filter.sort) : without(page, topic.id)
}

/**
 * Um post que não está na parte carregada passou a ter lugar nela (resposta nova, ou fixado no topo): a paginação não
 * passa mais por ele, só relendo. Post recém-criado chega à parte (forum:post).
 */
export function missesPost(page: ForumPosts, event: WsEvent, channelId: string, filter: PostFilter, hasMore: boolean): boolean {
  const { topic, parent_id } = (event.payload ?? {}) as ForumPayload
  if (!TOPIC_CHANGES.has(event.type) || !topic || parent_id !== channelId || !matches(topic, filter)) return false
  if (topic.message_count <= 1 || [...page.pinned, ...page.posts].some((p) => p.id === topic.id)) return false
  if (topic.pinned) return true
  const last = page.posts.at(-1)
  return filter.sort === 'activity' && (!hasMore || !last || Date.parse(topic.last_activity_at) > Date.parse(last.last_activity_at))
}

const TOPIC_CHANGES = new Set(['topic:update', 'topic:activity'])

const HANDLERS: Record<string, Handler> = {
  'forum:post': (page, { post, channel_id }, channelId, filter) => (post && channel_id === channelId && matches(post, filter) ? placed(page, post, filter.sort) : null),
  'topic:update': changed,
  'topic:activity': changed,
  'topic:delete': (page, { topic_id, parent_id }, channelId) => (topic_id && parent_id === channelId ? without(page, topic_id) : null)
}

/** Aplica um evento à lista aberta (null = não é deste fórum ou não muda nada). */
export function applyForumEvent(page: ForumPosts, event: WsEvent, channelId: string, filter: PostFilter): ForumPosts | null {
  return HANDLERS[event.type]?.(page, (event.payload ?? {}) as ForumPayload, channelId, filter) ?? null
}
