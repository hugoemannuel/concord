import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createGroupCallTracker,
  type GroupCallEventDeps,
  type GroupCallTracker
} from './groupCallEvents'
import { applyGroupCall, groupCallsFrom, type GroupCallPayload, type GroupCalls } from './groupCalls'

const payload = (over: Partial<GroupCallPayload> = {}): GroupCallPayload => ({
  conversation_id: 'g1',
  call_id: 'c1',
  participants: ['ana'],
  ringing: ['me'],
  ...over
})

describe('chamadas em grupo pelo WebSocket', () => {
  let calls: GroupCalls
  let ringing: string | null
  let list: GroupCallPayload[] | Error
  let deps: GroupCallEventDeps
  let tracker: GroupCallTracker
  const event = (over?: Partial<GroupCallPayload>): void =>
    tracker.handle({ type: 'call:group', payload: payload(over) })

  beforeEach(() => {
    calls = {}
    ringing = 'c1'
    list = []
    deps = {
      meId: () => 'me',
      list: vi.fn(async () => {
        if (list instanceof Error) throw list
        return list
      }),
      apply: (p) => (calls = applyGroupCall(calls, p)),
      replaceAll: (l) => (calls = groupCallsFrom(l)),
      calls: () => calls,
      ringingGroupCallId: () => ringing,
      stopRinging: () => (ringing = null)
    }
    tracker = createGroupCallTracker(deps)
  })

  it('segue tocando enquanto o servidor me chama', () => {
    event()
    expect(ringing).toBe('c1')
    event({ participants: ['ana', 'bia'] })
    expect(ringing).toBe('c1')
  })

  it('para quando atendo em outro aparelho, quando vence e quando a chamada acaba', () => {
    event({ participants: ['ana', 'me'], ringing: [] })
    expect(ringing).toBeNull()
    ringing = 'c1'
    event({ ended: true })
    expect(ringing).toBeNull()
  })

  it('a chamada de outro grupo não mexe no toque, nem antes do primeiro estado da que toca', () => {
    event({ conversation_id: 'g2', call_id: 'c2', ringing: [] })
    expect(ringing).toBe('c1')
  })

  it('ignora outros eventos', () => {
    tracker.handle({ type: 'call:ended', payload: { call_id: 'c1' } })
    expect(calls).toEqual({})
    expect(ringing).toBe('c1')
  })

  it('ao reconectar, a lista do servidor vale: o toque perdido no reinício para', async () => {
    event()
    await tracker.reload()
    expect(calls).toEqual({})
    expect(ringing).toBeNull()
  })

  it('evento no meio da leitura: relê, em vez de voltar para o estado velho', async () => {
    let reads = 0
    deps.list = vi.fn(async () => {
      if (reads++ === 0) {
        event() // a chamada começou depois de o servidor montar a resposta
        return []
      }
      return [payload()]
    })
    await tracker.reload()
    expect(reads).toBe(2)
    expect(calls.g1.callId).toBe('c1')
    expect(ringing).toBe('c1')
  })

  it('convite no meio da leitura: a resposta velha não apaga o toque', async () => {
    ringing = null
    let reads = 0
    deps.list = vi.fn(async () => {
      if (reads++ > 0) return [payload()]
      tracker.handle({ type: 'call:invite', payload: { call_id: 'c1' } })
      ringing = 'c1'
      return []
    })
    await tracker.reload()
    expect(ringing).toBe('c1')
  })

  it('sem resposta do servidor, nada muda', async () => {
    event()
    list = new Error('rede')
    await tracker.reload()
    expect(calls.g1.callId).toBe('c1')
    expect(ringing).toBe('c1')
  })
})
