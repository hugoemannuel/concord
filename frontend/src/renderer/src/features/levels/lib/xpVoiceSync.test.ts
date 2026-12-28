import { describe, expect, it } from 'vitest'
import {
  VOICE_RESYNC_COOLDOWN_MS,
  createVoiceResyncGate,
  didUnmuteLocally,
  isStaleOwnVoiceState,
  isStaleServerMuteStatus,
  type LocalVoiceView
} from './xpVoiceSync'

const activeOpen: LocalVoiceView = {
  status: 'active',
  callId: 'c1',
  muted: false,
  deafened: false
}

describe('isStaleServerMuteStatus', () => {
  const mutedEvent = {
    type: 'voice:xp_status',
    payload: { call_id: 'c1', earning: false, reason: 'muted' }
  }

  it('detecta servidor dizendo mutado enquanto o cliente está ativo e aberto', () => {
    expect(isStaleServerMuteStatus(mutedEvent, activeOpen)).toBe(true)
  })

  it('ignora quando o cliente está mutado, surdo, fora da call ou em outra call', () => {
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, muted: true })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, deafened: true })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, status: 'outgoing' })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, callId: null })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, callId: 'c2' })).toBe(false)
  })

  it('ignora outros eventos, earning=true ou outros motivos de pausa', () => {
    expect(isStaleServerMuteStatus({ type: 'voice:boost', payload: mutedEvent.payload }, activeOpen)).toBe(false)
    expect(
      isStaleServerMuteStatus(
        { type: 'voice:xp_status', payload: { call_id: 'c1', earning: true } },
        activeOpen
      )
    ).toBe(false)
    expect(
      isStaleServerMuteStatus(
        { type: 'voice:xp_status', payload: { call_id: 'c1', earning: false, reason: 'afk' } },
        activeOpen
      )
    ).toBe(false)
    expect(isStaleServerMuteStatus({ type: 'voice:xp_status', payload: null }, activeOpen)).toBe(false)
  })
})

describe('isStaleOwnVoiceState', () => {
  it('detecta divergência de muted ou deafened na call ativa', () => {
    expect(isStaleOwnVoiceState(activeOpen, { muted: true, deafened: false })).toBe(true)
    expect(isStaleOwnVoiceState(activeOpen, { muted: false, deafened: true })).toBe(true)
    expect(isStaleOwnVoiceState({ ...activeOpen, muted: true }, { muted: false, deafened: false })).toBe(true)
  })

  it('retorna false quando coincide ou não há call ativa/foto do servidor', () => {
    expect(isStaleOwnVoiceState(activeOpen, { muted: false, deafened: false })).toBe(false)
    expect(isStaleOwnVoiceState(activeOpen, undefined)).toBe(false)
    expect(isStaleOwnVoiceState({ ...activeOpen, status: 'idle' }, { muted: true })).toBe(false)
    expect(isStaleOwnVoiceState({ ...activeOpen, callId: null }, { muted: true })).toBe(false)
  })
})

describe('didUnmuteLocally', () => {
  it('detecta transição de mutado ou ensurdecido para aberto na mesma call', () => {
    expect(didUnmuteLocally({ ...activeOpen, muted: true }, activeOpen)).toBe(true)
    expect(didUnmuteLocally({ ...activeOpen, muted: true, deafened: true }, activeOpen)).toBe(true)
    expect(didUnmuteLocally({ ...activeOpen, deafened: true }, activeOpen)).toBe(true)
  })

  it('retorna false se continuou silencioso, já estava aberto ou trocou de call', () => {
    expect(didUnmuteLocally(activeOpen, activeOpen)).toBe(false)
    expect(didUnmuteLocally(activeOpen, { ...activeOpen, muted: true })).toBe(false)
    expect(
      didUnmuteLocally({ ...activeOpen, muted: true, deafened: true }, { ...activeOpen, muted: true })
    ).toBe(false)
    expect(didUnmuteLocally({ ...activeOpen, callId: 'c1', muted: true }, { ...activeOpen, callId: 'c2' })).toBe(
      false
    )
    expect(didUnmuteLocally({ ...activeOpen, muted: true }, { ...activeOpen, callId: null })).toBe(false)
  })
})

describe('createVoiceResyncGate', () => {
  it('aplica cooldown por call e libera após o intervalo ou reset', () => {
    let now = 1000
    const gate = createVoiceResyncGate(() => now)
    expect(gate.allow('c1')).toBe(true)
    expect(gate.allow('c1')).toBe(false)
    now += VOICE_RESYNC_COOLDOWN_MS - 1
    expect(gate.allow('c1')).toBe(false)
    now += 1
    expect(gate.allow('c1')).toBe(true)
    expect(gate.allow('c2')).toBe(true)
    gate.reset()
    expect(gate.allow('c2')).toBe(true)
  })
})
