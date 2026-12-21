import { useAuthStore } from '../../auth/store/authStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useTopicsStore } from '../store/topicsStore'
import { applyTopicEvent } from './topicEvents'
import { topicFixture as topic } from './topicFixture'

const known = () => useTopicsStore.getState().byId
const emit = (type: string, payload: object | null) => applyTopicEvent({ type, payload })

beforeEach(() => {
  useTopicsStore.getState().reset()
  useUnreadStore.getState().reset()
  useAuthStore.setState({ user: { id: 'ana' } as never })
})

describe('applyTopicEvent', () => {
  it.each(['topic:create', 'topic:update', 'topic:activity', 'topic:joined', 'topic:left', 'topic:message'])('%s guarda o tópico', (type) => {
    emit(type, { server_id: 's1', topic: topic({ owner_id: 'bia', message_count: 9 }) })
    expect(known().t1.message_count).toBe(9)
    expect(known().t1.joined).toBeUndefined()
  })

  it('tópico ou post que eu criei (até em outro aparelho) já nasce seguido', () => {
    emit('topic:create', { topic: topic() })
    expect(known().t1.joined).toBe(true)
    emit('forum:post', { post: topic({ id: 'p1' }) })
    expect(known().p1.joined).toBe(true)
  })

  it('post de outra pessoa não entra: a tela do fórum é que o mostra', () => {
    emit('forum:post', { post: topic({ id: 'p1', owner_id: 'bia' }) })
    expect(known().p1).toBeUndefined()
  })

  it('apagado ou saí dele: some a não lida, para o servidor não ficar aceso', () => {
    emit('topic:create', { topic: topic() })
    useUnreadStore.getState().add('t1', 's1')
    emit('topic:left', { server_id: 's1', topic: topic({ joined: false }) })
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
    useUnreadStore.getState().add('t1', 's1')
    emit('topic:delete', { server_id: 's1', parent_id: 'c1', topic_id: 't1' })
    expect(known().t1).toBeUndefined()
    expect(useUnreadStore.getState().byChannel.t1).toBeUndefined()
  })

  it('ignora o que não é de tópico', () => {
    emit('message:create', { message: {} })
    emit('topic:update', null)
    expect(known()).toEqual({})
  })

  it('mensagem no tópico aberto renova a atividade dele: não arquiva no meio da conversa', () => {
    emit('topic:create', { topic: topic() })
    emit('message:create', { message: { id: 'm', channel_id: 't1', created_at: '2026-12-22T09:00:00Z' } })
    expect(known().t1.last_activity_at).toBe('2026-12-22T09:00:00Z')
    emit('message:create', { message: { id: 'm', channel_id: 'c1', created_at: '2026-12-22T09:00:00Z' } })
    expect(Object.keys(known())).toEqual(['t1'])
  })
})
