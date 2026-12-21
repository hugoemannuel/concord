import { describe, expect, it } from 'vitest'
import type { Post, PostFilter } from '../api/forum'
import { postFixture as post } from './postFixture'
import { EMPTY_POSTS, missesPost, replyCount, withNewPost, withoutPost, withPage, withTopicChange, type PostList } from './postList'

const ALL: PostFilter = { sort: 'activity', tag: '', query: '' }
const list = (extra: Partial<PostList> = {}): PostList => ({ ...EMPTY_POSTS, ...extra })
const ids = (l: PostList): string[] => l.posts.map((p) => p.id)

describe('withPage', () => {
  it('a primeira página troca tudo; as outras somam sem repetir', () => {
    const first = withPage(list({ posts: [post({ id: 'velho' })] }), {
      pinned: [post({ id: 'fixo', pinned: true })],
      posts: [post({ id: 'a' }), post({ id: 'b' })],
      next_cursor: 'c1'
    }, 'replace')
    expect(ids(first)).toEqual(['a', 'b'])
    expect(first.pinned.map((p) => p.id)).toEqual(['fixo'])
    const next = withPage(first, { pinned: [], posts: [post({ id: 'b' }), post({ id: 'c' })] }, 'next')
    expect(ids(next)).toEqual(['a', 'b', 'c'])
    expect(next.pinned.map((p) => p.id)).toEqual(['fixo'])
    expect(next.cursor).toBeUndefined()
  })

  describe('releitura quando a conexão volta', () => {
    const loaded = list({ posts: ['a', 'b', 'c', 'd'].map((id) => post({ id })), cursor: 'fim' })
    const page = (...names: string[]): Post[] => names.map((id) => post({ id }))

    it('quem já rolou várias páginas continua com elas', () => {
      const next = withPage(loaded, { pinned: [], posts: page('novo', 'b'), next_cursor: 'c1' }, 'refresh')
      expect(ids(next)).toEqual(['novo', 'b', 'a', 'c', 'd'])
      expect(next.cursor).toBe('fim')
    })

    it('sem nada em comum, ou cabendo tudo numa página, recomeça', () => {
      const other = withPage(loaded, { pinned: [], posts: page('x', 'y'), next_cursor: 'c1' }, 'refresh')
      expect(ids(other)).toEqual(['x', 'y'])
      expect(other.cursor).toBe('c1')
      expect(ids(withPage(loaded, { pinned: [], posts: page('a') }, 'refresh'))).toEqual(['a'])
    })
  })
})

describe('missesPost', () => {
  const at = (hour: number): string => `2026-12-21T${hour}:00:00Z`
  const l = list({ posts: [post({ id: 'a', last_activity_at: at(12) }), post({ id: 'b', last_activity_at: at(10) })], cursor: 'c' })
  const active = (extra: Partial<Post> = {}): Post => post({ id: 'velho', last_activity_at: at(13), ...extra })

  it('resposta num post que ficou para trás do cursor', () => {
    expect(missesPost(l, active(), ALL)).toBe(true)
  })

  it.each([
    ['já está na lista', { id: 'a' }, ALL],
    ['ainda vem nas próximas páginas', { last_activity_at: at(9) }, ALL],
    ['post novo, que chega por outro evento', { message_count: 1 }, ALL],
    ['não passa no filtro', {}, { ...ALL, tag: 'x' }],
    ['ordem por criação não muda com atividade', {}, { ...ALL, sort: 'created' as const }]
  ])('não: %s', (_, extra, filter) => {
    expect(missesPost(l, active(extra), filter)).toBe(false)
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
