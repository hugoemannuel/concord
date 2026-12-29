import type { CallStateResponse } from '../../../call/api/calls'
import { cardVoiceOf, liveTarget, needsLeaveConfirm, type LiveInput } from './liveTarget'

const state = (over: Partial<CallStateResponse> = {}, call = {}): CallStateResponse => ({
  call: { id: 'c1', type: 'channel', channel_id: 'v1', initiator_id: 'u2', status: 'active', ...call },
  participants: [{ user_id: 'u2' }],
  screen_sharing: ['u2'],
  ...over
})

const input = (over: Partial<LiveInput> = {}): LiveInput => ({
  userId: 'u2',
  meId: 'u1',
  call: { phase: 'idle', callId: null },
  sharers: [],
  voice: { callId: 'c1', channelId: 'v1', live: true, locked: false },
  canConnect: () => true,
  ...over
})

describe('cardVoiceOf', () => {
  it('o canal em que a pessoa está e se transmite', () => {
    expect(cardVoiceOf([state()], 'u2')).toEqual({ callId: 'c1', channelId: 'v1', live: true, locked: false })
    expect(cardVoiceOf([state({ screen_sharing: undefined })], 'u2')?.live).toBe(false)
  })

  it('chamada acabada, de DM ou sem ela: nada', () => {
    expect(cardVoiceOf([state({}, { status: 'ended' }), state({}, { channel_id: null })], 'u2')).toBeNull()
    expect(cardVoiceOf([state()], 'u9')).toBeNull()
  })
})

describe('liveTarget', () => {
  it('fora da chamada: entrar no canal dela; na mesma: só assistir', () => {
    expect(liveTarget(input())).toEqual({ kind: 'join', callId: 'c1', channelId: 'v1' })
    expect(liveTarget(input({ call: { phase: 'active', callId: 'c1' } }))).toEqual({ kind: 'watch', callId: 'c1' })
    expect(liveTarget(input({ voice: null, sharers: ['u2'], call: { phase: 'active', callId: 'dm' } }))).toEqual({ kind: 'watch', callId: 'dm' })
  })

  it.each([
    ['sou eu', { meId: 'u2' }],
    ['não transmite', { voice: { callId: 'c1', channelId: 'v1', live: false, locked: false } }],
    ['sala trancada', { voice: { callId: 'c1', channelId: 'v1', live: true, locked: true } }],
    ['não posso entrar', { canConnect: () => false }]
  ])('%s: nada', (_, over) => {
    expect(liveTarget(input(over))).toBeNull()
  })

  it('só pergunta quando sai de outra chamada', () => {
    const join = { kind: 'join', callId: 'c1', channelId: 'v1' } as const
    expect(needsLeaveConfirm({ phase: 'idle', channelId: null }, join)).toBe(false)
    expect(needsLeaveConfirm({ phase: 'active', channelId: 'v2' }, join)).toBe(true)
    expect(needsLeaveConfirm({ phase: 'active', channelId: 'v2' }, { kind: 'watch', callId: 'c2' })).toBe(false)
  })
})
