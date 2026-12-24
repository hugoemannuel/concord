import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WsEvent } from '../../../shared/api/ws'

const h = vi.hoisted(() => ({ listener: null as ((e: WsEvent) => void) | null }))
vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: WsEvent) => void) => {
    h.listener = fn
    return () => (h.listener = null)
  }
}))

import { useFriendStore } from '../../friends/store/friendStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useAuthStore } from '../../auth/store/authStore'
import { pluginContext } from '../hooks/usePluginSession'
import { storageChange, subscribePlugin } from './channelFeed'

const place = { serverId: 's1', channelId: 'c1' }

beforeEach(() => {
  useFriendStore.setState({ blocked: [{ id: 'chato' }] as never })
  useServerStore.setState({
    currentServer: { id: 's1', name: 'Turma' } as never,
    channels: [{ id: 'c1', name: 'geral' }] as never,
    nicknames: { s1: { u2: 'Bi', me: 'Eu mesma' } }
  })
  useAuthStore.setState({ user: { id: 'me', username: 'ana', display_name: 'Ana', email: 'a@b.c' } as never })
})

describe('subscribePlugin', () => {
  const message = (over = {}): WsEvent => ({
    type: 'message:create',
    payload: { message: { id: 'm', channel_id: 'c1', author_id: 'u2', content: 'oi', created_at: 't', ...over } }
  })

  it('mensagem do canal vai com o apelido do servidor; de bloqueado, não', () => {
    const emit = vi.fn()
    const stop = subscribePlugin('p1', place, emit)
    h.listener?.(message())
    h.listener?.(message({ id: 'n', author_id: 'chato' }))
    h.listener?.(message({ id: 'o', author_id: 'u3', author: { username: 'caio', display_name: '' } }))
    expect(emit.mock.calls.map(([event, d]) => [event, d.autor.nome])).toEqual([
      ['mensagem', 'Bi'],
      ['mensagem', 'caio']
    ])
    stop()
    expect(h.listener).toBeNull()
  })

  it('armazenamento só deste plugin, neste servidor', () => {
    const emit = vi.fn()
    subscribePlugin('p1', place, emit)
    h.listener?.({ type: 'plugin:storage', payload: { server_id: 's1', plugin_id: 'p1', key: 'k', scope: 'server' } })
    expect(emit).toHaveBeenCalledWith('armazenamento', { chave: 'k', de: 'servidor' })
    for (const payload of [null, { server_id: 's2', plugin_id: 'p1', key: 'k' }, { server_id: 's1', plugin_id: 'p2', key: 'k' }]) {
      expect(storageChange({ type: 'plugin:storage', payload }, 'p1', 's1')).toBeNull()
    }
    expect(
      storageChange({ type: 'plugin:storage', payload: { server_id: 's1', plugin_id: 'p1', key: 'k', scope: 'me' } }, 'p1', 's1')
    ).toEqual({ chave: 'k', de: 'pessoa' })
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

  it('canal que sumiu e servidor trocado: nome vazio, sem estourar', () => {
    useAuthStore.setState({ user: null })
    expect(pluginContext({ serverId: 's9', channelId: 'c9' })).toEqual({
      servidor: { id: 's9', nome: '' },
      canal: { id: 'c9', nome: '' },
      pessoa: { id: '', nome: '' }
    })
  })
})
