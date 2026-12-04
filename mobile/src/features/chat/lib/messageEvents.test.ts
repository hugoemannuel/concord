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

  it('evento que não é de mensagem: null', () => {
    expect(applyMessageEvent([msg('m1')], { type: 'presence:update', payload: {} }, channel)).toBeNull()
  })
})
