import { request } from '../../../shared/api/client'
import type { UploadOptions } from '../../../shared/api/upload'
import { uploadMedia, type UploadMeta } from '../../chat/api/attachments'
import type { Attachment, MessageAuthor } from '../../chat/api/messages'
import type { Topic } from '../../topics/api/topics'

export type PostSort = 'activity' | 'created'

export interface ForumTag {
  id: string
  name: string
  /** Emoji comum ou "<:id>" (personalizado); vazio = sem. */
  emoji: string
}

export interface ForumSettings {
  channel_id: string
  guidelines: string
  default_sort: PostSort
  require_tag: boolean
  tags: ForumTag[]
}

/** O que se grava: etiqueta sem id é nova; a que não vier some do fórum e dos posts. */
export interface ForumSettingsInput extends Omit<ForumSettings, 'channel_id' | 'tags'> {
  tags: { id?: string; name: string; emoji: string }[]
}

/** Um post: um tópico com quem escreveu e o começo da primeira mensagem. */
export interface Post extends Topic {
  author: MessageAuthor | null
  preview: string
  image: Attachment | null
}

export interface PostPage {
  /** Só na primeira página. */
  pinned: Post[]
  posts: Post[]
  next_cursor?: string
}

export interface PostFilter {
  sort: PostSort
  /** Id da etiqueta ('' = todas). */
  tag: string
  /** Parte do título. */
  query: string
}

export interface NewPost {
  title: string
  content: string
  attachment_ids: string[]
  tag_ids: string[]
  /** Cargos marcados com @ no texto (o servidor confere cada um). */
  mention_role_ids: string[]
}

export function getForum(channelId: string): Promise<ForumSettings> {
  return request<ForumSettings>(`/forums/${channelId}`)
}

export function saveForum(channelId: string, input: ForumSettingsInput): Promise<ForumSettings> {
  return request<ForumSettings>(`/forums/${channelId}`, {
    method: 'PUT',
    body: JSON.stringify(input)
  })
}

export function listPosts(channelId: string, filter: PostFilter, cursor?: string): Promise<PostPage> {
  const query = new URLSearchParams({ sort: filter.sort })
  if (filter.tag) query.set('tag', filter.tag)
  if (filter.query) query.set('q', filter.query)
  if (cursor) query.set('cursor', cursor)
  return request<PostPage>(`/forums/${channelId}/posts?${query}`)
}

export function createPost(channelId: string, input: NewPost): Promise<Post> {
  return request<Post>(`/forums/${channelId}/posts`, { method: 'POST', body: JSON.stringify(input) })
}

/** Anexo de um post que ainda não existe: sobe para o fórum e entra no post ao publicar. */
export function uploadForumAttachment(
  channelId: string,
  file: Blob,
  meta: UploadMeta,
  opts: UploadOptions = {}
): Promise<Attachment> {
  return uploadMedia<Attachment>(`/forums/${channelId}/attachments`, file, meta, opts)
}
