import type { CallInfo, CallStateResponse } from '../api/calls'
import { applyVoiceEvent, hasVoice, replaceServerVoice, serverVoice, type VoiceChannels } from './voiceChannels'

const call = (id: string, channelId: string, serverId = 's1'): CallInfo => ({ id, type: 'channel', channel_id: channelId, server_id: serverId, initiator_id: 'ana', status: 'active' })
const person = (userId: string) => ({ user_id: userId, username: userId, display_name: userId.toUpperCase() })
const entry = (c: CallInfo, ...users: string[]): CallStateResponse => ({ call: c, participants: users.map(person) })
const people = (map: VoiceChannels, channel: string): string[] => (map[channel]?.participants ?? []).map((p) => p.user_id)
const join = (map: VoiceChannels, c: CallInfo, user: string): VoiceChannels => applyVoiceEvent(map, { type: 'call:channel_joined', payload: { call: c, participant: person(user) } })

describe('applyVoiceEvent', () => {
  it('entrar: canal vazio ganha a linha; quem já estava não se repete; chamada nova troca a velha', () => {
    const one = join({}, call('c1', 'voz'), 'ana')
    const two = join(join(one, call('c1', 'voz'), 'bia'), call('c1', 'voz'), 'bia')
    expect(people(two, 'voz')).toEqual(['ana', 'bia'])
    expect(people(join(two, call('c2', 'voz'), 'caio'), 'voz')).toEqual(['caio'])
  })

  it('sair: tira a pessoa; o último leva a linha; saída de outra chamada não mexe', () => {
    const map = { voz: entry(call('c1', 'voz'), 'ana', 'bia') }
    const leave = (m: VoiceChannels, call_id: string, user_id: string) => applyVoiceEvent(m, { type: 'call:channel_left', payload: { call_id, channel_id: 'voz', user_id } })
    expect(leave(map, 'velha', 'ana')).toBe(map)
    const one = leave(map, 'c1', 'ana')
    expect(people(one, 'voz')).toEqual(['bia'])
    expect(leave(one, 'c1', 'bia')).toEqual({})
  })

  it('ao vivo, cadeado e mudo mudam só a chamada do evento; quem sai deixa de estar ao vivo', () => {
    const map = { voz: entry(call('c1', 'voz'), 'ana', 'bia'), outra: entry(call('c2', 'outra'), 'caio') }
    const apply = (m: VoiceChannels, type: string, payload: object) => applyVoiceEvent(m, { type, payload: { call_id: 'c1', ...payload } })
    const live = apply(map, 'call:live', { user_id: 'ana', active: true })
    expect(live.voz!.screen_sharing).toEqual(['ana'])
    expect(live.outra).toBe(map.outra)
    expect(apply(live, 'call:live', { user_id: 'ana', active: false }).voz!.screen_sharing).toEqual([])
    expect(apply(live, 'call:channel_left', { channel_id: 'voz', user_id: 'ana' }).voz!.screen_sharing).toEqual([])
    // Mais alguém entra: o cadeado e o ao vivo continuam.
    const locked = join(apply(live, 'call:lock', { locked: true }), call('c1', 'voz'), 'davi')
    expect([locked.voz!.call?.locked, locked.voz!.screen_sharing]).toEqual([true, ['ana']])
    const muted = apply(live, 'call:voice', { user_id: 'bia', muted: true, deafened: false, server_muted: true })
    expect(muted.voz!.participants[1]).toMatchObject({ user_id: 'bia', muted: true, server_muted: true })
    expect(muted.voz!.participants[0]).toBe(map.voz.participants[0])
    expect(applyVoiceEvent(map, { type: 'call:live', payload: { call_id: 'x', user_id: 'ana', active: true } })).toBe(map)
  })

  it('a chamada acabou: some a linha; evento de outro assunto não mexe', () => {
    const map = { voz: entry(call('c1', 'voz'), 'ana') }
    expect(applyVoiceEvent(map, { type: 'call:channel_ended', payload: { call_id: 'c1', channel_id: 'voz' } })).toEqual({})
    expect(applyVoiceEvent(map, { type: 'message:create', payload: {} })).toBe(map)
  })
})

describe('replaceServerVoice', () => {
  it('troca só as chamadas do servidor lido, sem as vazias', () => {
    const map = { velho: entry(call('c1', 'velho'), 'ana'), outro: entry(call('c2', 'outro', 's2'), 'bia') }
    const next = replaceServerVoice(map, 's1', [entry(call('c3', 'novo'), 'caio'), entry(call('c4', 'vazio'))])
    expect(Object.keys(next).sort()).toEqual(['novo', 'outro'])
    expect(Object.keys(serverVoice(next, 's1'))).toEqual(['novo'])
    expect(serverVoice(next, null)).toEqual({})
    expect(hasVoice(next, 's1')).toBe(true)
    expect(hasVoice(replaceServerVoice(next, 's1', []), 's1')).toBe(false)
  })
})
