import { describe, expect, it } from 'vitest'
import type { Message } from '../../../chat/api/messages'
import { createMessageFeed, type PluginMessage } from './messageFeed'

const msg = (over: Partial<Message> = {}): Message =>
  ({ id: 'm1', author_id: 'u2', channel_id: 'c1', content: 'oi', created_at: 't', ...over }) as Message

function feed(messages: Partial<Message>[], type = 'message:create'): (PluginMessage | null)[] {
  const take = createMessageFeed({ channelId: 'c1', isBlocked: (id) => id === 'chato', nameOf: () => 'Bia' })
  return messages.map((m) => take({ type, payload: { message: msg(m) } }))
}

describe('createMessageFeed', () => {
  it('entrega só id, texto, hora e autor', () => {
    expect(feed([{ attachments: [], author: { id: 'u2', username: 'bia', display_name: 'Bia' } }])[0]).toEqual({
      id: 'm1',
      texto: 'oi',
      criadaEm: 't',
      autor: { id: 'u2', nome: 'Bia' }
    })
  })

  it.each<[string, Partial<Message>]>([
    ['de outro canal', { channel_id: 'c2' }],
    ['de DM', { channel_id: null, conversation_id: 'd1' }],
    ['de quem a pessoa bloqueou', { author_id: 'chato' }],
    ['que some sozinha', { expires_at: 't' }],
    ['de visualização única', { view_once: {} as never }],
    ['do sistema', { system_kind: 'birthday' }],
    ['sem texto', { content: '' }]
  ])('mensagem %s não passa', (_, over) => expect(feed([over])).toEqual([null]))

  it('a mesma mensagem pelas duas salas conta uma vez', () => {
    expect(feed([{}, {}]).filter(Boolean)).toHaveLength(1)
  })

  it('outros eventos não passam', () => {
    expect(feed([{}], 'message:update')).toEqual([null])
    const take = createMessageFeed({ channelId: 'c1', isBlocked: () => false, nameOf: () => '' })
    expect(take({ type: 'message:create', payload: null })).toBeNull()
  })
})
