// A lista de posts de um fórum na tela: páginas do servidor mais o que chega
// pelos eventos. Puro. A ordem é a do servidor: um evento muda o post no lugar,
// para a lista não pular embaixo de quem está lendo.
import type { Topic } from '../../topics/api/topics'
import type { Post, PostFilter, PostPage } from '../api/forum'

export interface PostList {
  pinned: Post[]
  posts: Post[]
  /** Há mais páginas; ausente = acabou. */
  cursor?: string
}

export const EMPTY_POSTS: PostList = { pinned: [], posts: [] }

export function withPage(list: PostList, page: PostPage, first: boolean): PostList {
  const cursor = page.next_cursor || undefined
  if (first) return { pinned: page.pinned, posts: page.posts, cursor }
  const known = new Set(list.posts.map((post) => post.id))
  return {
    pinned: list.pinned,
    posts: [...list.posts, ...page.posts.filter((post) => !known.has(post.id))],
    cursor
  }
}

const has = (list: PostList, id: string): boolean =>
  [...list.pinned, ...list.posts].some((post) => post.id === id)

function passes(post: Post, filter: PostFilter): boolean {
  const title = post.name.toLocaleLowerCase('pt-BR')
  const tagged = !filter.tag || post.tag_ids.includes(filter.tag)
  return tagged && title.includes(filter.query.trim().toLocaleLowerCase('pt-BR'))
}

/** Post novo, no topo da lista (se passa pelo filtro da tela). */
export function withNewPost(list: PostList, post: Post, filter: PostFilter): PostList {
  if (has(list, post.id) || !passes(post, filter)) return list
  return { ...list, posts: [post, ...list.posts] }
}

/** O tópico mudou (resposta, nome, etiquetas, fixado): atualiza o post dele. */
export function withTopicChange(list: PostList, topic: Topic): PostList {
  const old = [...list.pinned, ...list.posts].find((post) => post.id === topic.id)
  if (!old) return list
  const next: Post = {
    ...old,
    ...topic,
    joined: topic.joined ?? old.joined,
    author: old.author,
    preview: old.preview,
    image: old.image
  }
  if (old.pinned !== next.pinned) {
    const rest = withoutPost(list, topic.id)
    return next.pinned
      ? { ...rest, pinned: [next, ...rest.pinned] }
      : { ...rest, posts: [next, ...rest.posts] }
  }
  const swap = (posts: Post[]): Post[] => posts.map((post) => (post.id === next.id ? next : post))
  return { ...list, pinned: swap(list.pinned), posts: swap(list.posts) }
}

export function withoutPost(list: PostList, id: string): PostList {
  if (!has(list, id)) return list
  const keep = (posts: Post[]): Post[] => posts.filter((post) => post.id !== id)
  return { ...list, pinned: keep(list.pinned), posts: keep(list.posts) }
}

/** A primeira mensagem do post está na contagem; resposta é o resto. */
export const replyCount = (topic: Pick<Topic, 'message_count'>): number =>
  Math.max(0, topic.message_count - 1)
