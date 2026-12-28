import { describe, expect, it } from 'vitest'
import { channelBarInvite, voiceBarCallId } from './channelBarInvite'

describe('voiceBarCallId', () => {
  const activeHere = { status: 'active', type: 'channel', channelId: 'v1', callId: 'c1' }

  it('retorna a callId quando conectado na call ativa do canal de voz aberto', () => {
    expect(voiceBarCallId(activeHere, 'v1', 'voice')).toBe('c1')
  })

  it('retorna null em outro canal, conectando, ocioso, DM ou sem callId', () => {
    expect(voiceBarCallId(activeHere, 'v2', 'voice')).toBeNull()
    expect(voiceBarCallId({ ...activeHere, status: 'connecting' }, 'v1', 'voice')).toBeNull()
    expect(voiceBarCallId({ ...activeHere, status: 'idle' }, 'v1', 'voice')).toBeNull()
    expect(voiceBarCallId({ ...activeHere, type: 'dm' }, 'v1', 'voice')).toBeNull()
    expect(voiceBarCallId({ ...activeHere, callId: null }, 'v1', 'voice')).toBeNull()
  })

  it('retorna null quando o canal aberto não é voz (mesmo conectado em uma call)', () => {
    expect(voiceBarCallId(activeHere, 'v1', 'text')).toBeNull()
    expect(voiceBarCallId(activeHere, 'v1', 'forum')).toBeNull()
    expect(voiceBarCallId(activeHere, 'v1', undefined)).toBeNull()
  })

  it('retorna null sem channelId (ex.: canal 18+ fechado ou boas-vindas)', () => {
    expect(voiceBarCallId(activeHere, undefined, 'voice')).toBeNull()
    expect(voiceBarCallId(activeHere, undefined, undefined)).toBeNull()
  })
})

describe('channelBarInvite', () => {
  it('prefere o convite da call quando há callId ativa (mesmo sem CREATE_INVITE)', () => {
    expect(channelBarInvite('c1', true)).toEqual({ kind: 'call', callId: 'c1' })
    expect(channelBarInvite('c1', false)).toEqual({ kind: 'call', callId: 'c1' })
  })

  it('fora da call segue a permissão de convidar para o servidor', () => {
    expect(channelBarInvite(null, true)).toEqual({ kind: 'server' })
    expect(channelBarInvite(null, false)).toEqual({ kind: 'none' })
  })
})
