import type { Message } from '../../chat/api/messages'
import { topicFixture as topic } from './topicFixture'
import { withoutTopicCard, withTopicCard } from './sourceCard'

const msg = (id: string, over: Partial<Message> = {}): Message => ({ id, author_id: 'u', content: id, created_at: '', ...over })

describe('cartão do tópico na mensagem de origem', () => {
  it('criado ou com atividade nova: a mensagem ganha o cartão atualizado', () => {
    const list = withTopicCard([msg('m1'), msg('m2')], topic({ source_message_id: 'm2', message_count: 7 }))
    expect(list[0].topic).toBeUndefined()
    expect(list[1].topic).toEqual({ id: 't1', name: 'Raid de sábado', message_count: 7, last_activity_at: '2026-12-21T12:00:00Z', archived: false, locked: false })
  })

  it('tópico do zero não muda a lista', () => {
    const list = [msg('m1')]
    expect(withTopicCard(list, topic())).toBe(list)
  })

  it('apagado: o cartão some só da mensagem dele', () => {
    const list = withTopicCard([msg('m1'), msg('m2')], topic({ source_message_id: 'm2' }))
    expect(withoutTopicCard(list, 't1')[1].topic).toBeUndefined()
    expect(withoutTopicCard(list, 'outro')[1].topic?.id).toBe('t1')
  })
})
