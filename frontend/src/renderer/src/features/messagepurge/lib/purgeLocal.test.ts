import { describe, expect, it } from 'vitest'
import type { Message } from '../../chat/api/messages'
import { prunePurged } from './purgeLocal'

const msg = (id: string, author: string, hoursAgo: number, room: Partial<Message>): Message =>
  ({ id, author_id: author, content: 'x', created_at: new Date(NOW - hoursAgo * 3600_000).toISOString(), ...room }) as Message

const NOW = Date.parse('2026-12-13T12:00:00Z')
const byRoom = {
  'channel:c1': [msg('a1', 'ana', 2, { channel_id: 'c1' }), msg('b1', 'bia', 1, { channel_id: 'c1' }), msg('a0', 'ana', 48, { channel_id: 'c1' })],
  'channel:sys': [msg('a2', 'ana', 1, { channel_id: 'sys' })],
  'channel:c9': [msg('a9', 'ana', 1, { channel_id: 'c9' })],
  'conversation:d1': [msg('a3', 'ana', 1, { conversation_id: 'd1' })]
}
const ctx = { me: 'ana', now: NOW, channelsByServer: { s1: ['c1', 'sys'], s9: ['c9'] }, systemChannels: new Set(['sys']) }
const ids = (r: Record<string, Message[]>): Record<string, string[]> =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map((m) => m.id)]))

describe('tirar da tela o que a limpeza apagou', () => {
  it('um servidor, 24 horas: só as minhas recentes, fora o canal de sistema', () => {
    expect(ids(prunePurged(byRoom, { where: 'server', targetId: 's1', since: '24h' }, ctx))).toEqual({
      'channel:c1': ['b1', 'a0'],
      'channel:sys': ['a2'],
      'channel:c9': ['a9'],
      'conversation:d1': ['a3']
    })
  })

  it('todas as DMs', () => {
    expect(ids(prunePurged(byRoom, { where: 'dms', since: 'all' }, ctx))['conversation:d1']).toEqual([])
    expect(ids(prunePurged(byRoom, { where: 'dms', since: 'all' }, ctx))['channel:c1']).toEqual(['a1', 'b1', 'a0'])
  })

  it('tudo, desde sempre', () => {
    expect(ids(prunePurged(byRoom, { where: 'all', since: 'all' }, ctx))).toEqual({
      'channel:c1': ['b1'],
      'channel:sys': ['a2'],
      'channel:c9': [],
      'conversation:d1': []
    })
  })

  it('sala sem nada a tirar mantém o mesmo array', () => {
    const out = prunePurged(byRoom, { where: 'dm', targetId: 'd1', since: 'all' }, ctx)
    expect(out['channel:c1']).toBe(byRoom['channel:c1'])
  })
})
