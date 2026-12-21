import { beforeEach, describe, expect, it, vi } from 'vitest'
import { topicFixture as topic } from '../lib/topicFixture'
import type { Topic } from '../api/topics'

const api = vi.hoisted(() => ({ listServerTopics: vi.fn(), getTopic: vi.fn() }))
vi.mock('../api/topics', () => api)
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ accessToken: 'a', user: { id: 'eu' } }) }
}))

const { channelOfRoom, channelsWithTopics, parentOf, useTopicStore } = await import('./topicStore')
const store = (): ReturnType<typeof useTopicStore.getState> => useTopicStore.getState()
const known = (): string[] => Object.keys(store().byId).sort()
const answer = (...topics: Topic[]): void => void api.listServerTopics.mockResolvedValueOnce({ topics })

beforeEach(() => {
  vi.clearAllMocks()
  store().reset()
})

describe('topicStore', () => {
  it('guarda os ativos do servidor e diz de que canal cada um saiu', async () => {
    answer(topic(), topic({ id: 't2', parent_id: 'c2' }))
    await store().loadServer('s1')
    expect(known()).toEqual(['t1', 't2'])
    expect(parentOf('t2')).toBe('c2')
    expect(parentOf('c9')).toBe('c9')
  })

  it('reler tira o que sumiu da lista (apagado durante a queda), sem mexer em outro servidor', async () => {
    answer(topic(), topic({ id: 't2' }))
    await store().loadServer('s1')
    store().receive(topic({ id: 'x', server_id: 's2' }), topic({ id: 'arquivado', archived: true }))
    answer(topic())
    await store().loadServer('s1')
    expect(known()).toEqual(['arquivado', 't1', 'x'])
  })

  it('resposta velha que chega depois da nova não vale', async () => {
    let release: (value: { topics: Topic[] }) => void = () => {}
    api.listServerTopics.mockReturnValueOnce(new Promise((resolve) => (release = resolve)))
    const slow = store().loadServer('s1')
    answer(topic({ id: 'novo' }))
    await store().loadServer('s1')
    release({ topics: [topic({ id: 'velho' })] })
    await slow
    expect(known()).toEqual(['novo'])
  })

  it('falha ao carregar deixa como estava', async () => {
    store().receive(topic())
    api.listServerTopics.mockRejectedValueOnce(new Error('rede'))
    await store().loadServer('s1')
    expect(known()).toEqual(['t1'])
  })

  it('load busca um tópico fora da lista e guarda; o erro sobe para a tela', async () => {
    api.getTopic.mockResolvedValueOnce(topic({ id: 'velho', archived: true, joined: true }))
    await store().load('velho')
    expect(store().byId.velho.joined).toBe(true)
    api.getTopic.mockRejectedValueOnce(new Error('404'))
    await expect(store().load('zz')).rejects.toThrow('404')
  })

  it('touch: mensagem no tópico aberto renova a atividade; canal comum não vira tópico', () => {
    store().receive(topic({ joined: true }))
    store().touch('t1', '2026-12-22T00:00:00Z')
    store().touch('c1', '2026-12-22T00:00:00Z')
    expect(store().byId).toEqual({
      t1: topic({ joined: true, last_activity_at: '2026-12-22T00:00:00Z' })
    })
  })

  it('forgetParent tira os tópicos do canal apagado e diz quais eram', () => {
    store().receive(topic(), topic({ id: 't2' }), topic({ id: 't3', parent_id: 'c2' }))
    expect(store().forgetParent('c1')).toEqual(['t1', 't2'])
    expect(known()).toEqual(['t3'])
  })
})

describe('channelsWithTopics', () => {
  it('junta os tópicos conhecidos aos canais de cada servidor', () => {
    store().receive(topic(), topic({ id: 't2', server_id: 's2' }))
    expect(channelsWithTopics({ s1: ['c1'], s3: ['c9'] })).toEqual({ s1: ['c1', 't1'], s3: ['c9'] })
  })
})

describe('channelOfRoom', () => {
  it('troca o tópico pelo canal pai; o resto passa', () => {
    store().receive(topic())
    expect(channelOfRoom('channel:t1')).toBe('channel:c1')
    expect(channelOfRoom('channel:c2')).toBe('channel:c2')
    expect(channelOfRoom('conversation:d1')).toBe('conversation:d1')
    expect(channelOfRoom(null)).toBeNull()
  })
})
