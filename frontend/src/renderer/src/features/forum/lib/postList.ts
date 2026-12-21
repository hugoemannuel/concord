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

/**
 * replace: a página é a primeira e troca tudo. refresh: é a primeira, relida
 * porque a conexão voltou. next: a seguinte.
 */
export type PageMode = 'replace' | 'refresh' | 'next'

const without = (posts: Post[], known: Post[]): Post[] => {
  const ids = new Set(known.map((post) => post.id))
  return posts.filter((post) => !ids.has(post.id))
}

export function withPage(list: PostList, page: PostPage, mode: PageMode): PostList {
  const cursor = page.next_cursor || undefined
  if (mode === 'next') {
    return { pinned: list.pinned, posts: [...list.posts, ...without(page.posts, list.posts)], cursor }
  }
  // Quem já rolou várias páginas não volta à primeira: a relida entra por cima e o
  // resto fica. Sem nada em comum, faltaria o que há entre as duas: recomeça.
  const joins = mode === 'refresh' && without(page.posts, list.posts).length < page.posts.length
  if (!joins || !cursor) return { pinned: page.pinned, posts: page.posts, cursor }
  const rest = without(list.posts, [...page.posts, ...page.pinned])
  return { pinned: page.pinned, posts: [...page.posts, ...rest], cursor: rest.length > 0 ? list.cursor : cursor }
}

const has = (list: PostList, id: string): boolean =>
  [...list.pinned, ...list.posts].some((post) => post.id === id)

function passes(post: Pick<Topic, 'name' | 'tag_ids'>, filter: PostFilter): boolean {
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

/**
 * A atividade é de um post que devia estar na parte já carregada e não está: a
 * paginação não passa mais por ele, só relendo. Post recém-criado chega à parte.
 */
export function missesPost(list: PostList, topic: Topic, filter: PostFilter): boolean {
  if (filter.sort !== 'activity' || topic.message_count <= 1) return false
  if (has(list, topic.id) || !passes(topic, filter)) return false
  const last = list.posts.at(-1)
  return !list.cursor || !last || Date.parse(topic.last_activity_at) > Date.parse(last.last_activity_at)
}

export function withoutPost(list: PostList, id: string): PostList {
  if (!has(list, id)) return list
  const keep = (posts: Post[]): Post[] => posts.filter((post) => post.id !== id)
  return { ...list, pinned: keep(list.pinned), posts: keep(list.posts) }
}

/** A primeira mensagem do post está na contagem; resposta é o resto. */
export const replyCount = (topic: Pick<Topic, 'message_count'>): number =>
  Math.max(0, topic.message_count - 1)
