import { describe, expect, it } from 'vitest'
import type { PostFilter } from '../api/forum'
import { postFixture as post } from './postFixture'
import { EMPTY_POSTS, replyCount, withNewPost, withoutPost, withPage, withTopicChange, type PostList } from './postList'

const ALL: PostFilter = { sort: 'activity', tag: '', query: '' }
const list = (extra: Partial<PostList> = {}): PostList => ({ ...EMPTY_POSTS, ...extra })
const ids = (l: PostList): string[] => l.posts.map((p) => p.id)

describe('withPage', () => {
  it('a primeira página troca tudo; as outras somam sem repetir', () => {
    const first = withPage(list({ posts: [post({ id: 'velho' })] }), {
      pinned: [post({ id: 'fixo', pinned: true })],
      posts: [post({ id: 'a' }), post({ id: 'b' })],
      next_cursor: 'c1'
    }, true)
    expect(ids(first)).toEqual(['a', 'b'])
    expect(first.pinned.map((p) => p.id)).toEqual(['fixo'])
    const next = withPage(first, { pinned: [], posts: [post({ id: 'b' }), post({ id: 'c' })] }, false)
    expect(ids(next)).toEqual(['a', 'b', 'c'])
    expect(next.pinned.map((p) => p.id)).toEqual(['fixo'])
    expect(next.cursor).toBeUndefined()
  })
})

describe('withNewPost', () => {
  it('entra no topo uma vez só', () => {
    const once = withNewPost(list({ posts: [post({ id: 'a' })] }), post({ id: 'novo' }), ALL)
    expect(ids(once)).toEqual(['novo', 'a'])
    expect(withNewPost(once, post({ id: 'novo' }), ALL)).toBe(once)
  })

  it('só se passa pelo filtro da tela', () => {
    const l = list()
    expect(ids(withNewPost(l, post({ tag_ids: ['x'] }), { ...ALL, tag: 'x' }))).toEqual(['p1'])
    expect(withNewPost(l, post(), { ...ALL, tag: 'x' })).toBe(l)
    expect(ids(withNewPost(l, post(), { ...ALL, query: 'INSTALO' }))).toEqual(['p1'])
    expect(withNewPost(l, post(), { ...ALL, query: 'outra coisa' })).toBe(l)
  })
})

describe('withTopicChange', () => {
  const base = list({ posts: [post({ id: 'a' }), post({ id: 'b', joined: true })] })

  it('atualiza o post no lugar, sem perder autor, prévia e participação', () => {
    const next = withTopicChange(base, { ...post({ id: 'b' }), message_count: 9, joined: undefined })
    expect(ids(next)).toEqual(['a', 'b'])
    expect(next.posts[1]).toMatchObject({ message_count: 9, preview: 'Alguém ajuda?', joined: true })
  })

  it('fixar leva para o topo; desafixar devolve', () => {
    const pinned = withTopicChange(base, post({ id: 'b', pinned: true }))
    expect(pinned.pinned.map((p) => p.id)).toEqual(['b'])
    expect(ids(pinned)).toEqual(['a'])
    const back = withTopicChange(pinned, post({ id: 'b', pinned: false }))
    expect(back.pinned).toEqual([])
    expect(ids(back)).toEqual(['b', 'a'])
  })

  it('post fora da lista: a mesma referência', () => {
    expect(withTopicChange(base, post({ id: 'zz' }))).toBe(base)
  })
})

describe('withoutPost', () => {
  it('tira de onde estiver', () => {
    const l = list({ pinned: [post({ id: 'f' })], posts: [post({ id: 'a' })] })
    expect(withoutPost(l, 'f').pinned).toEqual([])
    expect(ids(withoutPost(l, 'a'))).toEqual([])
    expect(withoutPost(l, 'zz')).toBe(l)
  })
})

describe('replyCount', () => {
  it('não conta a primeira mensagem, mesmo se ela foi apagada', () => {
    expect(replyCount({ message_count: 4 })).toBe(3)
    expect(replyCount({ message_count: 0 })).toBe(0)
  })
})
