import { describe, expect, it } from 'vitest'
import type { Topic } from '../api/topics'
import { topicFixture } from './topicFixture'
import {
  forgetTopics,
  isArchived,
  mergeTopics,
  permissionsChanged,
  sidebarTopics,
  topicNews,
  topicsOfServer
} from './topicState'

const NOW = Date.parse('2026-12-21T12:00:00Z')
const ago = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString()

const topic = topicFixture
const map = (...list: Topic[]): Record<string, Topic> => Object.fromEntries(list.map((t) => [t.id, t]))

describe('isArchived', () => {
  it.each([
    ['ativo', {}, false],
    ['fechado à mão', { archived: true }, true],
    ['parado além do prazo, sem evento nenhum', { last_activity_at: ago(1441) }, true],
    ['prazo de 1 h', { auto_archive_minutes: 60 as const, last_activity_at: ago(61) }, true],
    ['prazo de 7 dias', { auto_archive_minutes: 10080 as const, last_activity_at: ago(1441) }, false]
  ])('%s', (_, extra, want) => {
    expect(isArchived(topic(extra), NOW)).toBe(want)
  })
})

describe('mergeTopics', () => {
  it('evento sem joined não apaga o que já se sabia', () => {
    const next = mergeTopics(map(topic({ joined: true })), [topic({ name: 'Outro' })])
    expect(next.t1).toMatchObject({ name: 'Outro', joined: true })
  })

  it('post de fórum entra só com o que é de tópico', () => {
    const post = { ...topic(), preview: 'x', image: { id: 'i' }, author: {} } as Topic
    expect(mergeTopics({}, [post]).t1).toEqual({ ...topic(), joined: undefined })
  })

  it('joined que veio vale', () => {
    expect(mergeTopics(map(topic({ joined: true })), [topic({ joined: false })]).t1.joined).toBe(false)
  })
})

describe('forgetTopics', () => {
  it('tira os pedidos e devolve o mesmo mapa quando não havia nenhum', () => {
    const all = map(topic(), topic({ id: 't2' }))
    expect(Object.keys(forgetTopics(all, ['t1']))).toEqual(['t2'])
    expect(forgetTopics(all, ['zz'])).toBe(all)
  })
})

describe('topicsOfServer', () => {
  it('só os do servidor', () => {
    const all = map(topic(), topic({ id: 't2', server_id: 's2' }))
    expect(topicsOfServer(all, 's1').map((t) => t.id)).toEqual(['t1'])
  })
})

describe('permissionsChanged', () => {
  it('o evento de permissões deste servidor e a confirmação de idade', () => {
    const type = 'server:permissions:invalidate'
    expect(permissionsChanged({ type, payload: { server_id: 's1' } }, 's1')).toBe(true)
    expect(permissionsChanged({ type, payload: { server_id: 's2' } }, 's1')).toBe(false)
    expect(permissionsChanged({ type: 'outro', payload: { server_id: 's1' } }, 's1')).toBe(false)
    expect(permissionsChanged({ type, payload: null }, 's1')).toBe(false)
    // Confirmei a idade: os tópicos dos canais 18+ aparecem.
    expect(permissionsChanged({ type: 'age_gate:update', payload: { status: 'confirmed' } }, 's1')).toBe(true)
  })
})

describe('topicNews', () => {
  it('não lida ou menção num tópico do canal', () => {
    const all = map(topic(), topic({ id: 't2', parent_id: 'c2' }))
    const counts = { unreadByRoom: { 'channel:t2': 1 }, mentionsByRoom: { 'channel:t1': 0 } }
    expect(topicNews(all, 'c1', counts)).toBe(false)
    expect(topicNews(all, 'c2', counts)).toBe(true)
    expect(topicNews(all, 'c1', { unreadByRoom: {}, mentionsByRoom: { 'channel:t1': 1 } })).toBe(true)
  })
})

describe('sidebarTopics', () => {
  const shown = (all: Topic[], extra = {}): string[] =>
    sidebarTopics(map(...all), {
      parentId: 'c1', forum: false, now: NOW, hasNews: () => false, limit: 2, ...extra
    }).shown.map((t) => t.id)

  it('os ativos do canal, da atividade mais nova para a mais velha', () => {
    const all = [
      topic({ id: 'velho', last_activity_at: ago(50) }),
      topic({ id: 'novo', last_activity_at: ago(5) }),
      topic({ id: 'arquivado', archived: true }),
      topic({ id: 'de-outro', parent_id: 'c2' })
    ]
    expect(shown(all)).toEqual(['novo', 'velho'])
  })

  it('de fórum, só os que sigo', () => {
    const all = [topic({ id: 'a' }), topic({ id: 'b', joined: true })]
    expect(shown(all, { forum: true })).toEqual(['b'])
  })

  it('o aberto e os que têm novidade aparecem mesmo arquivados ou fora do limite', () => {
    const all = [
      topic({ id: 'a', last_activity_at: ago(1) }),
      topic({ id: 'b', last_activity_at: ago(2) }),
      topic({ id: 'c', last_activity_at: ago(3) }),
      topic({ id: 'd', last_activity_at: ago(4) }),
      topic({ id: 'e', archived: true })
    ]
    const opts = { activeId: 'e', hasNews: (id: string) => id === 'd' }
    expect(shown(all, opts)).toEqual(['a', 'b', 'd', 'e'])
  })

  it('diz quantos ficaram de fora', () => {
    const all = ['a', 'b', 'c', 'd'].map((id, i) => topic({ id, last_activity_at: ago(i) }))
    const view = sidebarTopics(map(...all), {
      parentId: 'c1', forum: false, now: NOW, hasNews: () => false, limit: 2
    })
    expect(view.hidden).toBe(2)
  })
})
