import { describe, expect, it } from 'vitest'
import type { ConversationSummary } from '../../chat/api/conversations'
import type { Channel } from '../../servers/api/channels'
import { topicFixture as topic } from '../../topics/lib/topicFixture'
import { channelShortcutTarget, type ChannelShortcutInput } from './channelShortcut'

const channel = (id: string): Channel => ({ id, server_id: 's1', name: id, type: 'text' }) as Channel
const dm = (id: string): ConversationSummary =>
  ({ id, type: 'dm', other_user: { id: `u-${id}` }, members: [] }) as unknown as ConversationSummary

const input = (extra: Partial<ChannelShortcutInput>): ChannelShortcutInput => ({
  path: '/servers/s1/channels/c1',
  dir: 1,
  onlyUnread: false,
  channels: [channel('c1'), channel('c2')],
  topics: { t1: topic() },
  conversations: [dm('a'), dm('b')],
  meId: 'eu',
  unreadByRoom: {},
  now: Date.parse('2026-12-21T12:00:00Z'),
  ...extra
})

describe('channelShortcutTarget', () => {
  it('no servidor: anda pelos canais e pelos tópicos deles, dando a volta', () => {
    expect(channelShortcutTarget(input({}))).toBe('/servers/s1/channels/c1/topicos/t1')
    expect(channelShortcutTarget(input({ path: '/servers/s1/channels/c1/topicos/t1' }))).toBe(
      '/servers/s1/channels/c2'
    )
    expect(channelShortcutTarget(input({ dir: -1 }))).toBe('/servers/s1/channels/c2')
  })

  it('de um tópico arquivado aberto, segue para o próximo canal em vez de voltar ao começo', () => {
    const topics = { t1: topic({ archived: true }) }
    expect(channelShortcutTarget(input({ topics, path: '/servers/s1/channels/c1/topicos/t1' }))).toBe(
      '/servers/s1/channels/c2'
    )
  })

  it('só com não lidas: pula o resto; nada novo, não sai do lugar', () => {
    const unread = { onlyUnread: true, unreadByRoom: { 'channel:c2': 1 } }
    expect(channelShortcutTarget(input(unread))).toBe('/servers/s1/channels/c2')
    expect(channelShortcutTarget(input({ onlyUnread: true }))).toBeNull()
  })

  it('fora de servidor: anda pelas DMs', () => {
    expect(channelShortcutTarget(input({ path: '/dm/u-a' }))).toBe('/dm/u-b')
    expect(
      channelShortcutTarget(
        input({ path: '/friends', onlyUnread: true, unreadByRoom: { 'conversation:b': 2 } })
      )
    ).toBe('/dm/u-b')
  })
})
