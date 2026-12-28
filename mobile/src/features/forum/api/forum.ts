import { request } from '../../../shared/api/client'
import type { Attachment, MessageAuthor } from '../../chat/api/messages'
import type { Topic } from '../../topics/api/topics'

export type ForumSort = 'activity' | 'created'

/** Etiqueta do fórum. `emoji`: um emoji comum ou `<:id>`; vazio = sem. */
export interface ForumTag {
  id: string
  name: string
  emoji: string
}

export interface ForumSettings {
  channel_id: string
  guidelines: string
  default_sort: ForumSort
  /** Post novo precisa de pelo menos uma etiqueta. */
  require_tag: boolean
  tags: ForumTag[]
}

/** Um post na lista: o tópico, quem escreveu, o começo da mensagem e a primeira imagem. */
export interface Post extends Topic {
  author: MessageAuthor | null
  preview: string
  image: Attachment | null
}

export interface PostPage {
  /** Só vem na primeira página. */
  pinned?: Post[]
  posts: Post[]
  next_cursor?: string
}

export interface PostFilter {
  sort: ForumSort
  tag?: string
  q?: string
}

export interface NewPost {
  title: string
  content: string
  attachment_ids?: string[]
  tag_ids?: string[]
  mention_role_ids?: string[]
}

export const getForumSettings = (channelId: string): Promise<ForumSettings> => request<ForumSettings>(`/forums/${channelId}`)

/** Etiqueta com `id` continua (e muda); sem `id` é nova; a que ficou de fora é apagada. */
export type ForumSettingsInput = Omit<ForumSettings, 'channel_id' | 'tags'> & { tags: (Omit<ForumTag, 'id'> & { id?: string })[] }

export const saveForumSettings = (channelId: string, input: ForumSettingsInput): Promise<ForumSettings> => request<ForumSettings>(`/forums/${channelId}`, { method: 'PUT', body: JSON.stringify(input) })

export function listPosts(channelId: string, { sort, tag, q }: PostFilter, cursor?: string): Promise<PostPage> {
  const query = new URLSearchParams({ sort })
  if (tag) query.set('tag', tag)
  if (q) query.set('q', q)
  if (cursor) query.set('cursor', cursor)
  return request<PostPage>(`/forums/${channelId}/posts?${query.toString()}`)
}

export const createPost = (channelId: string, post: NewPost): Promise<Post> => request<Post>(`/forums/${channelId}/posts`, { method: 'POST', body: JSON.stringify(post) })
