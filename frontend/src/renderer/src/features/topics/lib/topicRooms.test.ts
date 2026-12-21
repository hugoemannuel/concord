import { describe, expect, it } from 'vitest'
import type { Message } from '../../chat/api/messages'
import { topicFixture as topic } from './topicFixture'
import { withoutTopicCard, withoutTopicRooms, withTopicCard, type TopicRoomsState } from './topicRooms'

const msg = (id: string, extra: Partial<Message> = {}): Message =>
  ({ id, author_id: 'ana', content: id, created_at: id, ...extra }) as Message

describe('withTopicCard', () => {
  it('põe e atualiza o cartão na mensagem de origem', () => {
    const rooms = { 'channel:c1': [msg('m1'), msg('m2')] }
    const next = withTopicCard(rooms, topic({ source_message_id: 'm2', message_count: 7 }))
    expect(next['channel:c1'][1].topic).toMatchObject({ id: 't1', name: 'Churrasco', message_count: 7 })
    expect(next['channel:c1'][0]).toBe(rooms['channel:c1'][0])
  })

  it('sem origem, canal fechado ou origem fora da lista: a mesma referência', () => {
    const rooms = { 'channel:c1': [msg('m1')] }
    expect(withTopicCard(rooms, topic())).toBe(rooms)
    expect(withTopicCard(rooms, topic({ source_message_id: 'antiga' }))).toBe(rooms)
    expect(withTopicCard({}, topic({ source_message_id: 'm1' }))).toEqual({})
  })
})

describe('withoutTopicCard', () => {
  it('tópico apagado: a mensagem fica sem cartão', () => {
    const card = { id: 't1', name: 'x', message_count: 1, last_activity_at: '', archived: false, locked: false }
    const rooms = { 'channel:c1': [msg('m1', { topic: card }), msg('m2')] }
    expect(withoutTopicCard(rooms, 'c1', 't1')['channel:c1'][0].topic).toBeNull()
    expect(withoutTopicCard(rooms, 'c1', 'outro')).toBe(rooms)
    expect(withoutTopicCard(rooms, 'c9', 't1')).toBe(rooms)
  })
})

describe('withoutTopicRooms', () => {
  it('tira a sala e desconta do servidor só o que era dela', () => {
    const state: TopicRoomsState = {
      messagesByRoom: { 'channel:t1': [], 'channel:c1': [] },
      unreadByRoom: { 'channel:t1': 3, 'channel:c1': 1 },
      mentionsByRoom: { 'channel:t1': 1 },
      unreadByServer: { s1: 4 },
      mentionsByServer: { s1: 1 },
      activeRoom: 'channel:t1'
    }
    expect(withoutTopicRooms(state, ['t1'], 's1')).toEqual({
      messagesByRoom: { 'channel:c1': [] },
      unreadByRoom: { 'channel:c1': 1 },
      mentionsByRoom: {},
      unreadByServer: { s1: 1 },
      mentionsByServer: { s1: 0 },
      activeRoom: null
    })
  })
})
