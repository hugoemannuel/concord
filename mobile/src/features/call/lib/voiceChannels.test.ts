import type { CallInfo, CallStateResponse } from '../api/calls'
import { applyVoiceEvent, hasVoice, replaceServerVoice, type VoiceChannels } from './voiceChannels'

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
    expect(hasVoice(next, 's1')).toBe(true)
    expect(hasVoice(replaceServerVoice(next, 's1', []), 's1')).toBe(false)
  })
})
