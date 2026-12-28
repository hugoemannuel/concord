import { topicFixture } from '../../topics/lib/topicFixture'
import type { Message } from '../api/messages'
import { applyMessageEvent } from './messageEvents'

const msg = (id: string, over: Partial<Message> = {}): Message => ({
  id,
  author_id: 'u1',
  channel_id: 'c1',
  content: id,
  created_at: `2026-12-01T10:00:0${id.slice(-1)}Z`,
  ...over
})
const channel = { kind: 'channel' as const, id: 'c1' }

describe('applyMessageEvent', () => {
  it('nova mensagem do chat entra; de outro chat não', () => {
    const list = [msg('m1')]
    expect(applyMessageEvent(list, { type: 'message:create', payload: { message: msg('m2') } }, channel)?.map((m) => m.id)).toEqual(['m2', 'm1'])
    expect(applyMessageEvent(list, { type: 'message:create', payload: { message: msg('m3', { channel_id: 'c2' }) } }, channel)).toBeNull()
  })

  it('exclusão tira a mensagem e as respostas a ela mostram "excluída"', () => {
    const reply = msg('m2', { reply_to_id: 'm1', reply_to: { id: 'm1', author_id: 'u1', content: 'm1' } })
    const out = applyMessageEvent([reply, msg('m1')], { type: 'message:delete', payload: { message_id: 'm1', channel_id: 'c1' } }, channel)
    expect(out?.map((m) => m.id)).toEqual(['m2'])
    expect(out?.[0].reply_to).toBeNull()
    expect(out?.[0].reply_to_id).toBe('m1')
  })

  it('reação de alguém soma e tira no chip', () => {
    const list = [msg('m1')]
    const added = applyMessageEvent(list, { type: 'message:reaction:add', payload: { channel_id: 'c1', message_id: 'm1', user_id: 'u2', emoji: '🔥' } }, channel)
    expect(added?.[0].reactions).toEqual([{ emoji: '🔥', count: 1, user_ids: ['u2'] }])
    const removed = applyMessageEvent(added!, { type: 'message:reaction:remove', payload: { channel_id: 'c1', message_id: 'm1', user_id: 'u2', emoji: '🔥' } }, channel)
    expect(removed?.[0].reactions).toEqual([])
  })

  it('super reação chega marcada; a normal por cima troca a forma', () => {
    const payload = { channel_id: 'c1', message_id: 'm1', user_id: 'u2', emoji: '🔥' }
    const added = applyMessageEvent([msg('m1')], { type: 'message:reaction:add', payload: { ...payload, super: true } }, channel)
    expect(added?.[0].reactions).toEqual([{ emoji: '🔥', count: 1, user_ids: ['u2'], super_user_ids: ['u2'] }])
    const swapped = applyMessageEvent(added!, { type: 'message:reaction:add', payload }, channel)
    expect(swapped?.[0].reactions).toEqual([{ emoji: '🔥', count: 1, user_ids: ['u2'] }])
  })

  it('reação de outra sala é ignorada', () => {
    const payload = { conversation_id: 'd1', message_id: 'm1', user_id: 'u2', emoji: '🔥' }
    expect(applyMessageEvent([msg('m1')], { type: 'message:reaction:add', payload }, channel)).toBeNull()
  })

  it('fixar e desafixar marcam a mensagem do canal', () => {
    const pinned = applyMessageEvent([msg('m1')], { type: 'channel:pin:add', payload: { channel_id: 'c1', message: { id: 'm1', pinned_at: '2026-12-01T11:00:00Z' } } }, channel)
    expect(pinned?.[0].pinned_at).toBe('2026-12-01T11:00:00Z')
    const unpinned = applyMessageEvent(pinned!, { type: 'channel:pin:remove', payload: { channel_id: 'c1', message_id: 'm1' } }, channel)
    expect(unpinned?.[0].pinned_at).toBeNull()
  })

  // Regressão: editar uma antiga não carregada a punha sozinha no fim do histórico, e a rolagem pulava tudo no meio.
  it('edição de mensagem que não está carregada não entra na lista', () => {
    const list = [msg('m5')]
    expect(applyMessageEvent(list, { type: 'message:update', payload: { message: msg('m1') } }, channel)).toBe(list)
  })

  it('evento que não é de mensagem: null', () => {
    expect(applyMessageEvent([msg('m1')], { type: 'presence:update', payload: {} }, channel)).toBeNull()
  })

  it('message:poll:update: contagens novas; o meu voto só muda quando quem votou fui eu', () => {
    const poll = { question: 'Jantar?', answers: [{ answer_id: 1, text: 'Pizza', count: 0, me_voted: false }, { answer_id: 2, text: 'Sushi', count: 0, me_voted: false }], allow_multiselect: false, expires_at: '2099-01-01T00:00:00Z', total_voters: 0 }
    const list = [{ id: 'p', author_id: 'a', content: '', created_at: '', channel_id: 'c1', poll }]
    const counted = { ...poll, total_voters: 1, answers: [{ ...poll.answers[0], count: 1 }, poll.answers[1]] }
    const event = (voter: string) => ({ type: 'message:poll:update', payload: { message_id: 'p', channel_id: 'c1', poll: counted, voter_id: voter, voter_answer_ids: [1] } })
    const byOther = applyMessageEvent(list, event('ana'), { kind: 'channel', id: 'c1' }, 'eu')!
    expect(byOther[0].poll?.answers[0]).toEqual(expect.objectContaining({ count: 1, me_voted: false }))
    const byMe = applyMessageEvent(list, event('eu'), { kind: 'channel', id: 'c1' }, 'eu')!
    expect(byMe[0].poll?.answers[0].me_voted).toBe(true)
    expect(applyMessageEvent(list, event('eu'), { kind: 'channel', id: 'outro' }, 'eu')).toBeNull()
  })

  describe('cartão do tópico na mensagem de origem', () => {
    const topic = topicFixture({ source_message_id: 'm1' })
    const opened = () => applyMessageEvent([msg('m1'), msg('m2')], { type: 'topic:create', payload: { parent_id: 'c1', topic } }, channel)!

    it('tópico criado: o cartão aparece; com mensagem nova, a contagem sobe; apagado, some', () => {
      expect(opened()[0].topic).toMatchObject({ id: 't1', message_count: 3 })
      const busier = applyMessageEvent(opened(), { type: 'topic:activity', payload: { parent_id: 'c1', topic: { ...topic, message_count: 4 } } }, channel)
      expect(busier?.[0].topic?.message_count).toBe(4)
      const gone = applyMessageEvent(opened(), { type: 'topic:delete', payload: { parent_id: 'c1', topic_id: 't1' } }, channel)
      expect(gone?.[0].topic).toBeUndefined()
    })

    // O message:update não traz o tópico: editar ou fixar a mensagem de origem não pode tirar o cartão.
    it('editar a mensagem de origem mantém o cartão', () => {
      const edited = applyMessageEvent(opened(), { type: 'message:update', payload: { message: msg('m1', { content: 'novo' }) } }, channel)
      expect(edited?.find((m) => m.id === 'm1')).toMatchObject({ content: 'novo', topic: { id: 't1' } })
    })

    it('tópico de outro canal não mexe nesta lista', () => {
      expect(applyMessageEvent([msg('m1')], { type: 'topic:create', payload: { parent_id: 'c2', topic } }, channel)).toBeNull()
    })
  })

  it('limpeza das minhas mensagens: saem as minhas do período, só nas salas do alcance', () => {
    const now = Date.parse('2026-12-01T10:30:00Z')
    const old = msg('m0', { created_at: '2026-12-01T08:00:00Z' })
    const list = [msg('m3', { author_id: 'u2', reply_to_id: 'm1', reply_to: { id: 'm1', author_id: 'u1', content: 'm1' } }), msg('m1'), old]
    const purge = { scope: { where: 'server', targetId: 's1', since: '1h' }, me: 'u1', now, channelIds: ['c1'], systemChannelIds: [] as string[] }
    const run = (over: object) => applyMessageEvent(list, { type: 'local:messages:purged', payload: { purge: { ...purge, ...over } } }, channel)
    expect(run({})?.map((m) => m.id)).toEqual(['m3', 'm0'])
    expect(run({})?.[0].reply_to).toBeNull()
    expect(run({ scope: { where: 'all', since: 'all' } })?.map((m) => m.id)).toEqual(['m3'])
    expect(run({ channelIds: ['c2'] })).toBeNull()
    expect(run({ systemChannelIds: ['c1'] })).toBeNull()
    expect(run({ scope: { where: 'dms', since: 'all' } })).toBeNull()
  })
})
