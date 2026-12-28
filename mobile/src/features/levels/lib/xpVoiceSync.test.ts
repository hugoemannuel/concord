import {
  VOICE_RESYNC_COOLDOWN_MS,
  createVoiceResyncGate,
  didUnmuteLocally,
  isStaleServerMuteStatus,
  type LocalVoiceView
} from './xpVoiceSync'

const activeOpen: LocalVoiceView = {
  active: true,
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

  it('ignora quando está mutado, surdo, fora da call ativa ou em outra call', () => {
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, muted: true })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, deafened: true })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, active: false })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, callId: null })).toBe(false)
    expect(isStaleServerMuteStatus(mutedEvent, { ...activeOpen, callId: 'c2' })).toBe(false)
  })

  it('ignora outros eventos, earning=true ou outros motivos', () => {
    expect(isStaleServerMuteStatus({ type: 'voice:boost', payload: mutedEvent.payload }, activeOpen)).toBe(false)
    expect(
      isStaleServerMuteStatus({ type: 'voice:xp_status', payload: { call_id: 'c1', earning: true } }, activeOpen)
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

describe('didUnmuteLocally', () => {
  it('detecta transição de mutado ou ensurdecido para aberto na mesma call', () => {
    expect(didUnmuteLocally({ ...activeOpen, muted: true }, activeOpen)).toBe(true)
    expect(didUnmuteLocally({ ...activeOpen, deafened: true }, activeOpen)).toBe(true)
    expect(didUnmuteLocally({ ...activeOpen, muted: true, deafened: true }, activeOpen)).toBe(true)
  })

  it('retorna false quando não saiu do estado silencioso ou trocou de call', () => {
    expect(didUnmuteLocally(activeOpen, activeOpen)).toBe(false)
    expect(didUnmuteLocally(activeOpen, { ...activeOpen, muted: true })).toBe(false)
    expect(didUnmuteLocally({ ...activeOpen, muted: true, callId: 'c1' }, { ...activeOpen, callId: 'c2' })).toBe(false)
    expect(didUnmuteLocally({ ...activeOpen, muted: true }, { ...activeOpen, callId: null })).toBe(false)
  })
})

describe('createVoiceResyncGate', () => {
  it('aplica cooldown por call e libera após o intervalo ou reset', () => {
    let now = 1000
    const gate = createVoiceResyncGate(() => now)
    expect(gate.allow('c1')).toBe(true)
    expect(gate.allow('c1')).toBe(false)
    now += VOICE_RESYNC_COOLDOWN_MS
    expect(gate.allow('c1')).toBe(true)
    expect(gate.allow('c2')).toBe(true)
    gate.reset()
    expect(gate.allow('c2')).toBe(true)
  })
})
