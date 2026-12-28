import { useUnreadStore } from '../../chat/store/unreadStore'
import { topicFixture } from '../../topics/lib/topicFixture'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { useServersStore } from '../store/serversStore'
import { markServerRead } from './markServerRead'

const channel = (id: string) => ({ id }) as never

describe('markServerRead', () => {
  it('zera o servidor, os canais e os tópicos dele; o outro servidor fica como estava', () => {
    useServersStore.setState({ channelsByServer: { s1: [channel('c1'), channel('c2')], s2: [channel('c3')] } })
    useTopicsStore.setState({ byId: { t1: topicFixture({ id: 't1', server_id: 's1' }) } })
    const { add } = useUnreadStore.getState()
    for (const [id, server] of [['c1', 's1'], ['c1', 's1'], ['t1', 's1'], ['c3', 's2']]) add(id, server)
    markServerRead('s1')
    const { byChannel, byServer } = useUnreadStore.getState()
    expect(byServer).toEqual({ s2: 1 })
    expect(byChannel).toEqual({ c3: 1 })
  })

  it('servidor cujos canais ainda não carregaram: o ponto dele some assim mesmo', () => {
    useUnreadStore.getState().reset()
    useUnreadStore.getState().add('x1', 's9')
    markServerRead('s9')
    expect(useUnreadStore.getState().byServer).toEqual({})
  })
})
