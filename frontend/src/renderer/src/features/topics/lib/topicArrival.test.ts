import { describe, expect, it } from 'vitest'
import type { Message } from '../../chat/api/messages'
import { topicFixture as topic } from './topicFixture'
import { followsTopic, topicAlert } from './topicArrival'

const msg = (extra: Partial<Message> = {}): Message =>
  ({
    id: 'm1',
    author_id: 'ana',
    author: { id: 'ana', username: 'ana', display_name: 'Ana' },
    channel_id: 't1',
    content: 'levo o carvão',
    created_at: 'x',
    ...extra
  }) as Message

describe('followsTopic', () => {
  it.each([
    ['canal comum', undefined, {}, false],
    ['participo', topic({ joined: true }), {}, true],
    ['não participo', topic({ joined: false }), {}, false],
    ['ainda não sei: só quem participa recebe', topic(), {}, true],
    ['ainda não sei, mas veio por @all', topic(), { mention_everyone: 'all' as const }, false],
    ['ainda não sei, mas veio por cargo', topic(), { mention_roles: [{ id: 'r', handle: 'mods' }] }, false]
  ])('%s', (_, t, extra, want) => {
    expect(followsTopic(t, msg(extra))).toBe(want)
  })
})

describe('topicAlert', () => {
  it('mensagem sem menção: autor e tópico no título, e abre o tópico', () => {
    expect(topicAlert(topic(), msg(), null, { ana: 'Aninha' })).toEqual({
      kind: 'message',
      title: 'Aninha em Churrasco',
      body: 'levo o carvão',
      route: '/servers/s1/channels/c1/topicos/t1'
    })
  })

  it('menção: o aviso da menção, com a rota do tópico', () => {
    const mention = { kind: 'mention' as const, title: 'Ana mencionou você', body: 'oi', route: '/x' }
    expect(topicAlert(topic(), msg(), mention)).toEqual({
      ...mention,
      route: '/servers/s1/channels/c1/topicos/t1'
    })
  })
})
