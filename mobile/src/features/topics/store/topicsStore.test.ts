import { ApiError } from '../../../shared/api/client'
import { getTopic, listServerTopics } from '../api/topics'
import { topicFixture as topic } from '../lib/topicFixture'
import { useTopicsStore } from './topicsStore'

jest.mock('../api/topics', () => ({ listServerTopics: jest.fn(), getTopic: jest.fn() }))

const state = () => useTopicsStore.getState()

describe('topicsStore', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    state().reset()
  })

  it('carregar o servidor troca os tópicos dele e deixa os dos outros', async () => {
    state().put(topic({ id: 'sumiu' }))
    state().put(topic({ id: 'outro', server_id: 's2' }))
    jest.mocked(listServerTopics).mockResolvedValue([topic({ id: 'novo' })])
    await state().loadServer('s1')
    expect(Object.keys(state().byId).sort()).toEqual(['novo', 'outro'])
  })

  it('falha ao carregar: fica o que havia', async () => {
    state().put(topic())
    jest.mocked(listServerTopics).mockRejectedValue(new ApiError(0, 'x'))
    await state().loadServer('s1')
    expect(state().byId.t1).toBeDefined()
  })

  it('evento sem "joined" não esquece que eu sigo', () => {
    state().put(topic({ joined: true }))
    state().put(topic({ name: 'Outro nome' }))
    expect(state().byId.t1).toMatchObject({ name: 'Outro nome', joined: true })
    state().put(topic({ joined: false }))
    expect(state().byId.t1.joined).toBe(false)
  })

  it('buscar um só: guarda; 404 marca como apagado; sem rede não marca', async () => {
    jest.mocked(getTopic).mockResolvedValueOnce(topic({ joined: true }))
    await state().fetchTopic('t1')
    expect(state().byId.t1.joined).toBe(true)
    jest.mocked(getTopic).mockRejectedValueOnce(new ApiError(404, 'x', 'topic_not_found'))
    await state().fetchTopic('t2')
    expect(state().gone.t2).toBe(true)
    jest.mocked(getTopic).mockRejectedValueOnce(new ApiError(0, 'x'))
    await state().fetchTopic('t3')
    expect(state().gone.t3).toBeUndefined()
  })

  it('apagado sai da lista e fica marcado', () => {
    state().put(topic())
    state().remove('t1')
    expect(state().byId.t1).toBeUndefined()
    expect(state().gone.t1).toBe(true)
    state().put(topic())
    expect(state().gone.t1).toBeUndefined()
  })
})
