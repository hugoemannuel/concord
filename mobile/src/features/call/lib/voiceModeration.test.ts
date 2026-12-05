import type { CallStateResponse } from '../api/calls'
import { Perm } from '../../servers/lib/permissions'
import { NO_VOICE } from './callTypes'
import { moveTargets, voiceMenuItems, voicePowers, voiceSpotOf } from './voiceModeration'

const calls = [
  {
    call: { id: 'c1', channel_id: 'voz1', status: 'active' },
    participants: [{ user_id: 'u2', server_muted: true, server_deafened: false, muted: false, deafened: false }]
  },
  { call: { id: 'c2', channel_id: 'voz2', status: 'ended' }, participants: [{ user_id: 'u3' }] }
] as unknown as CallStateResponse[]

const access = (perms: number, canModerate = true) => ({
  canModerateVoiceMember: () => canModerate,
  canInChannel: (_channelId: string, want: number) => (perms & want) === want
})

describe('voiceModeration', () => {
  it('acha a call e o canal em que a pessoa está, com o estado de voz', () => {
    expect(voiceSpotOf(calls, 'u2')).toEqual({
      callId: 'c1',
      channelId: 'voz1',
      voice: { muted: false, deafened: false, serverMuted: true, serverDeafened: false }
    })
  })

  it('call encerrada ou pessoa fora de canal: nada', () => {
    expect(voiceSpotOf(calls, 'u3')).toBeNull()
    expect(voiceSpotOf(calls, 'u9')).toBeNull()
  })

  it('cada poder pede a permissão no canal da pessoa e a hierarquia', () => {
    expect(voicePowers(access(Perm.MUTE_MEMBERS | Perm.MOVE_MEMBERS), 'me', 'u2', 'voz1')).toEqual({
      mute: true,
      deafen: false,
      disconnect: false,
      move: true
    })
    expect(voicePowers(access(Perm.MUTE_MEMBERS, false), 'me', 'u2', 'voz1')).toEqual({ mute: false, deafen: false, disconnect: false, move: false })
  })

  it('eu mesmo não me modero pelo menu', () => {
    expect(voicePowers(access(Perm.MUTE_MEMBERS), 'me', 'me', 'voz1').mute).toBe(false)
  })

  it('mover para: os outros canais de voz', () => {
    const channels = [
      { id: 'voz1', name: 'Geral', type: 'voice' },
      { id: 'voz2', name: 'Jogos', type: 'voice' },
      { id: 't1', name: 'chat', type: 'text' }
    ]
    expect(moveTargets(channels, 'voz1', true)).toEqual([{ id: 'voz2', name: 'Jogos' }])
    expect(moveTargets(channels, 'voz1', false)).toEqual([])
  })

  it('itens do menu: o texto segue o estado de agora e desconectar fica por último', () => {
    const all = { mute: true, deafen: true, disconnect: true, move: true }
    expect(voiceMenuItems(NO_VOICE, all).map((i) => i.label)).toEqual(['Silenciar no servidor', 'Ensurdecer no servidor', 'Desconectar da chamada'])
    expect(voiceMenuItems({ ...NO_VOICE, serverMuted: true, serverDeafened: true }, all).map((i) => i.label)).toEqual([
      'Liberar a fala no servidor',
      'Liberar o áudio no servidor',
      'Desconectar da chamada'
    ])
    expect(voiceMenuItems(NO_VOICE, { mute: false, deafen: false, disconnect: false, move: true })).toEqual([])
  })
})
