import { useUnreadStore } from '../../chat/store/unreadStore'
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
    useUnreadStore.getState().reset()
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

  it('arquivado com não lida continua na lista na recarga; se foi apagado, a não lida sai do servidor', async () => {
    const unread = useUnreadStore.getState()
    state().put(topic({ id: 'arquivou' }))
    state().put(topic({ id: 'apagado' }))
    unread.add('arquivou', 's1')
    unread.add('apagado', 's1')
    jest.mocked(listServerTopics).mockResolvedValue([])
    jest.mocked(getTopic).mockImplementation((id) => (id === 'apagado' ? Promise.reject(new ApiError(404, 'x')) : Promise.resolve(topic({ id, archived: true }))))
    await state().loadServer('s1')
    expect(Object.keys(state().byId)).toEqual(['arquivou'])
    expect(state().byId.arquivou.archived).toBe(true)
    expect(useUnreadStore.getState().byServer.s1).toBe(1)
  })

  describe('resposta pedida antes de um evento', () => {
    let answer: (topics: ReturnType<typeof topic>[]) => void = () => {}
    const ask = () => {
      jest.mocked(listServerTopics).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      return state().loadServer('s1')
    }

    it('não ressuscita o tópico apagado, nem esquece o criado, nem desfaz a mudança', async () => {
      state().put(topic({ id: 'apagado' }))
      state().put(topic({ id: 'mudou' }))
      const loading = ask()
      state().remove('apagado')
      state().put(topic({ id: 'mudou', name: 'Novo nome' }))
      state().put(topic({ id: 'criado' }))
      answer([topic({ id: 'apagado' }), topic({ id: 'mudou', joined: true })])
      await loading
      expect(Object.keys(state().byId).sort()).toEqual(['criado', 'mudou'])
      expect(state().byId.mudou).toMatchObject({ name: 'Novo nome', joined: true })
    })

    it('não vale depois de sair da conta, nem depois de um pedido mais novo', async () => {
      const loading = ask()
      state().reset()
      answer([topic()])
      await loading
      expect(state().byId).toEqual({})
      const old = ask()
      const answerOld = answer
      const recent = ask()
      answer([topic({ id: 'novo' })])
      await recent
      answerOld([topic({ id: 'velho' })])
      await old
      expect(Object.keys(state().byId)).toEqual(['novo'])
    })

    it('a busca de um só também não ressuscita', async () => {
      let give: (t: ReturnType<typeof topic>) => void = () => {}
      jest.mocked(getTopic).mockReturnValueOnce(new Promise((resolve) => (give = resolve)))
      const fetching = state().fetchTopic('t1')
      state().remove('t1')
      give(topic())
      await fetching
      expect(state().byId.t1).toBeUndefined()
    })
  })

  it('a última atividade não anda para trás', () => {
    state().put(topic({ last_activity_at: '2026-12-21T13:00:00Z' }))
    state().put(topic({ name: 'Outro', last_activity_at: '2026-12-21T12:00:00Z' }))
    expect(state().byId.t1).toMatchObject({ name: 'Outro', last_activity_at: '2026-12-21T13:00:00Z' })
  })
})
