import { describe, expect, it } from 'vitest'
import type { Channel } from '../../servers/api/channels'
import { topicFixture as topic } from './topicFixture'
import { mutedChannelRows, serverNavTargets } from './topicNav'

const NOW = Date.parse('2026-12-21T12:00:00Z')
const channel = (id: string, extra: Partial<Channel> = {}): Channel =>
  ({ id, server_id: 's1', name: id, type: 'text', ...extra }) as Channel

describe('serverNavTargets', () => {
  it('canais de texto e fóruns na ordem, cada um seguido dos tópicos da barra', () => {
    const targets = serverNavTargets({
      serverId: 's1',
      channels: [channel('c1'), channel('v1', { type: 'voice' }), channel('f1', { type: 'forum' }), channel('x', { server_id: 's2' })],
      topics: {
        t1: topic(),
        velho: topic({ id: 'velho', archived: true }),
        p1: topic({ id: 'p1', parent_id: 'f1', joined: true }),
        p2: topic({ id: 'p2', parent_id: 'f1' })
      },
      hasNews: () => false,
      now: NOW
    })
    expect(targets).toEqual([
      { path: '/servers/s1/channels/c1', room: 'channel:c1' },
      { path: '/servers/s1/channels/c1/topicos/t1', room: 'channel:t1' },
      { path: '/servers/s1/channels/f1', room: 'channel:f1' },
      { path: '/servers/s1/channels/f1/topicos/p1', room: 'channel:p1' }
    ])
  })
})

describe('mutedChannelRows', () => {
  const names = { s1: { c1: 'geral' } }
  it('canal com # e tópico sem, cada um com o servidor dele', () => {
    expect(mutedChannelRows(['c1', 't1', 'sumido'], names, { t1: topic() })).toEqual([
      { id: 'c1', serverId: 's1', label: '#geral', name: 'geral' },
      { id: 't1', serverId: 's1', label: 'Churrasco', name: 'Churrasco' }
    ])
  })
})
