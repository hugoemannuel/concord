import type { CallStateResponse } from '../api/calls'
import { applyListEvent, callsByChannel, type ServerCalls } from './voiceList'

const call = { id: 'c1', type: 'channel' as const, channel_id: 'v1', server_id: 's1', initiator_id: 'u1', status: 'active' as const }
const ana = { user_id: 'u1', display_name: 'Ana' }
const bia = { user_id: 'u2', display_name: 'Bia' }
const state = (over: Partial<CallStateResponse> = {}): CallStateResponse => ({ call, participants: [ana, bia], ...over })
const list = (over: Partial<CallStateResponse> = {}): ServerCalls => callsByChannel([state(over)])
const ids = (map: ServerCalls, channelId = 'v1') => map[channelId]?.participants.map((p) => p.user_id)

describe('callsByChannel', () => {
  it('separa por canal e deixa de fora a sem canal, a encerrada e a vazia', () => {
    const map = callsByChannel([
      state(),
      { call: null, participants: [] },
      state({ call: { ...call, channel_id: null } }),
      state({ call: { ...call, channel_id: 'v2', status: 'ended' } }),
      state({ call: { ...call, channel_id: 'v3' }, participants: [] })
    ])
    expect(Object.keys(map)).toEqual(['v1'])
  })
})

describe('applyListEvent', () => {
  it('quem entra aparece na hora, sem repetir; a chamada nova do canal troca a linha', () => {
    const caio = { user_id: 'u3', display_name: 'Caio' }
    const joined = applyListEvent(list(), { type: 'call:channel_joined', payload: { call, participant: caio } })
    expect(ids(joined)).toEqual(['u1', 'u2', 'u3'])
    expect(ids(applyListEvent(joined, { type: 'call:channel_joined', payload: { call, participant: caio } }))).toEqual(['u1', 'u2', 'u3'])
    const other = applyListEvent(joined, { type: 'call:channel_joined', payload: { call: { ...call, id: 'c2' }, participant: caio } })
    expect(ids(other)).toEqual(['u3'])
  })

  it('quem sai some da lista e do ao vivo; o último leva o canal', () => {
    const left = applyListEvent(list({ screen_sharing: ['u1'] }), { type: 'call:channel_left', payload: { call_id: 'c1', channel_id: 'v1', user_id: 'u1' } })
    expect(ids(left)).toEqual(['u2'])
    expect(left.v1!.screen_sharing).toEqual([])
    expect(applyListEvent(left, { type: 'call:channel_left', payload: { call_id: 'c1', channel_id: 'v1', user_id: 'u2' } })).toEqual({})
  })

  it('fim da chamada tira o canal; o fim de uma chamada antiga, não', () => {
    expect(applyListEvent(list(), { type: 'call:channel_ended', payload: { call_id: 'c1', channel_id: 'v1' } })).toEqual({})
    const map = list()
    expect(applyListEvent(map, { type: 'call:channel_ended', payload: { call_id: 'velha', channel_id: 'v1' } })).toBe(map)
  })

  it('ao vivo, cadeado e mudo mudam só a chamada do evento', () => {
    const live = applyListEvent(list(), { type: 'call:live', payload: { call_id: 'c1', user_id: 'u1', active: true } })
    expect(live.v1!.screen_sharing).toEqual(['u1'])
    expect(applyListEvent(live, { type: 'call:live', payload: { call_id: 'c1', user_id: 'u1', active: false } }).v1!.screen_sharing).toEqual([])
    expect(applyListEvent(live, { type: 'call:lock', payload: { call_id: 'c1', locked: true } }).v1!.call?.locked).toBe(true)
    const muted = applyListEvent(live, { type: 'call:voice', payload: { call_id: 'c1', user_id: 'u2', muted: true, deafened: false, server_muted: true } })
    expect(muted.v1!.participants[1]).toMatchObject({ user_id: 'u2', muted: true, server_muted: true })
    expect(muted.v1!.participants[0]).toBe(ana)
  })

  it('evento de outra coisa, de outra chamada ou sem conteúdo não muda nada', () => {
    const map = list()
    expect(applyListEvent(map, { type: 'message:new', payload: {} })).toBe(map)
    expect(applyListEvent(map, { type: 'call:live', payload: { call_id: 'x', user_id: 'u1', active: true } })).toBe(map)
    expect(applyListEvent(map, { type: 'call:channel_joined', payload: undefined })).toBe(map)
  })
})
