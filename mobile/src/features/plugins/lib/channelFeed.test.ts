import type { WsEvent } from '../../../shared/api/ws'

const mockWs: { listener: ((e: WsEvent) => void) | null } = { listener: null }
jest.mock('../../../shared/api/ws', () => ({
  ...jest.requireActual<object>('../../../shared/api/ws'),
  onWsEvent: (fn: (e: WsEvent) => void) => {
    mockWs.listener = fn
    return () => (mockWs.listener = null)
  }
}))

import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServersStore } from '../../servers/store/serversStore'
import { pluginContext } from '../hooks/usePluginSession'
import { storageChange, subscribePlugin } from './channelFeed'

const place = { serverId: 's1', channelId: 'c1', channelName: 'geral' }

beforeEach(() => {
  useFriendsStore.setState({ blocked: [{ id: 'chato' }] as never })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Turma' }] as never })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u2', nickname: 'Bi' }, { user_id: 'me', nickname: 'Eu mesma' }, { user_id: 'u3', nickname: '' }] } })
  useAuthStore.setState({ user: { id: 'me', username: 'ana', display_name: 'Ana', email: 'a@b.c' } as never })
})

describe('subscribePlugin', () => {
  const message = (over = {}): WsEvent => ({
    type: 'message:create',
    payload: { message: { id: 'm', channel_id: 'c1', author_id: 'u2', content: 'oi', created_at: 't', ...over } }
  })

  it('mensagem do canal vai com o apelido do servidor; de bloqueado, não', () => {
    const emit = jest.fn()
    const stop = subscribePlugin('p1', place, emit)
    mockWs.listener?.(message())
    mockWs.listener?.(message({ id: 'n', author_id: 'chato' }))
    mockWs.listener?.(message({ id: 'o', author_id: 'u3', author: { username: 'caio', display_name: '' } }))
    expect(emit.mock.calls.map(([event, d]) => [event, d.autor.nome])).toEqual([
      ['mensagem', 'Bi'],
      ['mensagem', 'caio']
    ])
    stop()
    expect(mockWs.listener).toBeNull()
  })

  it('armazenamento só deste plugin, neste servidor', () => {
    const emit = jest.fn()
    subscribePlugin('p1', place, emit)
    mockWs.listener?.({ type: 'plugin:storage', payload: { server_id: 's1', plugin_id: 'p1', key: 'k', scope: 'server' } })
    expect(emit).toHaveBeenCalledWith('armazenamento', { chave: 'k', de: 'servidor' })
    for (const payload of [null, { server_id: 's2', plugin_id: 'p1', key: 'k' }, { server_id: 's1', plugin_id: 'p2', key: 'k' }]) {
      expect(storageChange({ type: 'plugin:storage', payload }, 'p1', 's1')).toBeNull()
    }
    expect(storageChange({ type: 'plugin:storage', payload: { server_id: 's1', plugin_id: 'p1', key: 'k', scope: 'me' } }, 'p1', 's1')).toEqual({ chave: 'k', de: 'pessoa' })
  })
})

describe('pluginContext', () => {
  it('nomes de agora e nada além deles (sem e-mail, sem @)', () => {
    expect(pluginContext(place)).toEqual({
      servidor: { id: 's1', nome: 'Turma' },
      canal: { id: 'c1', nome: 'geral' },
      pessoa: { id: 'me', nome: 'Eu mesma' }
    })
  })

  it('servidor que sumiu e sem conta: nome vazio, sem estourar', () => {
    useAuthStore.setState({ user: null })
    expect(pluginContext({ serverId: 's9', channelId: 'c9', channelName: '' })).toEqual({
      servidor: { id: 's9', nome: '' },
      canal: { id: 'c9', nome: '' },
      pessoa: { id: '', nome: '' }
    })
  })
})
