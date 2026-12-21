import type { Message } from '../../chat/api/messages'
import { useTopicsStore } from '../store/topicsStore'
import { followsTopic, topicOfMessage } from './topicArrival'
import { topicFixture as topic } from './topicFixture'

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm', author_id: 'bia', channel_id: 't1', content: 'oi', created_at: '', ...over })

describe('mensagem de tópico', () => {
  it('acha o tópico pelo canal da mensagem', () => {
    useTopicsStore.getState().put(topic())
    expect(topicOfMessage(msg())?.id).toBe('t1')
    expect(topicOfMessage(msg({ channel_id: 'c1' }))).toBeUndefined()
    expect(topicOfMessage(msg({ channel_id: null, conversation_id: 'd1' }))).toBeUndefined()
    useTopicsStore.getState().reset()
  })

  it.each([
    ['canal comum', undefined, {}, false],
    ['participo', topic({ joined: true }), {}, true],
    ['saí dele', topic({ joined: false }), {}, false],
    ['ainda não sei: quem recebe é quem participa', topic(), {}, true],
    ['ainda não sei, mas veio por @all', topic(), { mention_everyone: 'all' as const }, false],
    ['ainda não sei, mas veio por cargo', topic(), { mention_roles: [{ id: 'r', handle: 'mods' }] }, false]
  ])('%s', (_name, t, over, want) => {
    expect(followsTopic(t, msg(over))).toBe(want)
  })
})
