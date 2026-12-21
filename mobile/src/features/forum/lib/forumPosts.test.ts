import type { Topic } from '../../topics/api/topics'
import type { PostFilter } from '../api/forum'
import { applyForumEvent, joinPages, missesPost, repliesLabel, type ForumPosts } from './forumPosts'
import { postFixture as post } from './postFixture'

const byActivity: PostFilter = { sort: 'activity' }
const at = (hour: number): string => `2026-12-21T${String(hour).padStart(2, '0')}:00:00Z`
const list = (...posts: ForumPosts['posts']): ForumPosts => ({ pinned: [], posts })
const event = (type: string, payload: object) => ({ type, payload })
const ids = (page: ForumPosts | null) => page && [page.pinned.map((p) => p.id), page.posts.map((p) => p.id)]
const topicOf = ({ author: _a, preview: _p, image: _i, ...topic }: ReturnType<typeof post>): Topic => topic

describe('repliesLabel', () => {
  it('a primeira mensagem não é resposta', () => {
    expect(repliesLabel(0)).toBe('Sem respostas')
    expect(repliesLabel(1)).toBe('Sem respostas')
    expect(repliesLabel(2)).toBe('1 resposta')
    expect(repliesLabel(9)).toBe('8 respostas')
  })
})

describe('joinPages', () => {
  it('a página seguinte não repete o que mudou de lugar', () => {
    const page = joinPages(list(post({ id: 'a' })), { posts: [post({ id: 'a' }), post({ id: 'b' })] })
    expect(page.posts.map((p) => p.id)).toEqual(['a', 'b'])
  })
})

describe('applyForumEvent', () => {
  const a = post({ id: 'a', last_activity_at: at(10), created_at: at(9) })
  const b = post({ id: 'b', last_activity_at: at(8), created_at: at(8) })

  it('post novo entra na frente; o que não passa no filtro, não', () => {
    const novo = event('forum:post', { channel_id: 'f1', post: post({ id: 'n', name: 'Bug no vídeo', tag_ids: ['g1'], last_activity_at: at(12), created_at: at(12) }) })
    expect(ids(applyForumEvent(list(a, b), novo, 'f1', byActivity))).toEqual([[], ['n', 'a', 'b']])
    expect(ids(applyForumEvent(list(a), novo, 'f1', { ...byActivity, tag: 'g1', q: 'VIDEO' }))).toEqual([[], ['n', 'a']])
    expect(applyForumEvent(list(a), novo, 'f1', { ...byActivity, tag: 'g2' })).toBeNull()
    expect(applyForumEvent(list(a), novo, 'f1', { ...byActivity, q: 'som' })).toBeNull()
    expect(applyForumEvent(list(a), novo, 'outro', byActivity)).toBeNull()
  })

  it('resposta nova sobe o post na ordem de atividade, sem perder autor e começo da mensagem', () => {
    const busy = event('topic:activity', { parent_id: 'f1', topic: { ...topicOf(b), message_count: 5, last_activity_at: at(13) } })
    const page = applyForumEvent(list(a, b), busy, 'f1', byActivity)
    expect(ids(page)).toEqual([[], ['b', 'a']])
    expect(page?.posts[0]).toMatchObject({ message_count: 5, preview: 'começou hoje cedo', author: { id: 'ana' } })
    expect(ids(applyForumEvent(list(a, b), busy, 'f1', { sort: 'created' }))).toEqual([[], ['a', 'b']])
  })

  it('fixado vai para o topo e volta quando desafixado', () => {
    const pinned = applyForumEvent(list(a, b), event('topic:update', { parent_id: 'f1', topic: { ...topicOf(b), pinned: true } }), 'f1', byActivity)
    expect(ids(pinned)).toEqual([['b'], ['a']])
    expect(ids(applyForumEvent(pinned!, event('topic:update', { parent_id: 'f1', topic: { ...topicOf(b), pinned: false } }), 'f1', byActivity))).toEqual([[], ['a', 'b']])
  })

  it('apagado sai; post que não está na lista e outros eventos não mudam nada', () => {
    expect(ids(applyForumEvent(list(a, b), event('topic:delete', { parent_id: 'f1', topic_id: 'a' }), 'f1', byActivity))).toEqual([[], ['b']])
    expect(applyForumEvent(list(a), event('topic:update', { parent_id: 'f1', topic: topicOf(b) }), 'f1', byActivity)).toBeNull()
    expect(applyForumEvent(list(a), event('message:create', {}), 'f1', byActivity)).toBeNull()
  })
})

describe('missesPost', () => {
  const page = list(post({ id: 'a', last_activity_at: at(10) }))
  const far = (over = {}) => event('topic:activity', { parent_id: 'f1', topic: { ...topicOf(post({ id: 'z', message_count: 5, last_activity_at: at(12) })), ...over } })

  it('resposta num post de uma página que ainda não carregou', () => {
    expect(missesPost(page, far(), 'f1', byActivity, true)).toBe(true)
  })

  it.each([
    ['já está na lista', { id: 'a' }],
    ['ainda vai aparecer rolando', { last_activity_at: at(8) }],
    ['acabou de ser criado', { message_count: 1 }]
  ])('%s: não', (_name, over) => {
    expect(missesPost(page, far(over), 'f1', byActivity, true)).toBe(false)
  })

  it('por criação, só o fixado muda de lugar; o filtro e o fórum valem', () => {
    const created: PostFilter = { sort: 'created' }
    expect(missesPost(page, far(), 'f1', created, true)).toBe(false)
    expect(missesPost(page, far({ pinned: true }), 'f1', created, true)).toBe(true)
    expect(missesPost(page, far(), 'f1', { ...byActivity, tag: 'g9' }, true)).toBe(false)
    expect(missesPost(page, far(), 'f2', byActivity, true)).toBe(false)
  })
})
