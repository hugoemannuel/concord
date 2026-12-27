import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XP_STATUS_EXPIRE_MS, useXpStatusStore } from './xpStatusStore'

const send = (payload: unknown): void => {
  useXpStatusStore.getState().handleWsEvent({ type: 'voice:xp_status', payload })
}

describe('xpStatusStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useXpStatusStore.getState().reset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('ignora outros eventos e payloads inválidos', () => {
    useXpStatusStore.getState().handleWsEvent({ type: 'voice:boost', payload: { call_id: 'c1' } })
    send(null)
    send({})
    send({ call_id: 'c1' })
    expect(useXpStatusStore.getState().pausedByCall).toEqual({})
  })

  it('grava o motivo de pausa (fallback para no_listeners) e expira em 25 s', () => {
    send({ call_id: 'c1', earning: false, reason: 'afk' })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('afk')

    send({ call_id: 'c2', earning: false, reason: 'desconhecido' })
    expect(useXpStatusStore.getState().pausedByCall.c2).toBe('no_listeners')

    vi.advanceTimersByTime(XP_STATUS_EXPIRE_MS - 1)
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('afk')
    vi.advanceTimersByTime(1)
    expect(useXpStatusStore.getState().pausedByCall).toEqual({})
  })

  it('heartbeat renova o prazo e earning=true limpa na hora', () => {
    send({ call_id: 'c1', earning: false, reason: 'afk' })
    vi.advanceTimersByTime(XP_STATUS_EXPIRE_MS - 5_000)
    send({ call_id: 'c1', earning: false, reason: 'afk' })
    vi.advanceTimersByTime(10_000)
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('afk')

    send({ call_id: 'c1', earning: true })
    expect(useXpStatusStore.getState().pausedByCall.c1).toBeUndefined()
  })

  it('clearReason só remove se o motivo bater', () => {
    send({ call_id: 'c1', earning: false, reason: 'no_listeners' })
    useXpStatusStore.getState().clearReason('c1', 'afk')
    expect(useXpStatusStore.getState().pausedByCall.c1).toBe('no_listeners')

    send({ call_id: 'c1', earning: false, reason: 'afk' })
    useXpStatusStore.getState().clearReason('c1', 'afk')
    expect(useXpStatusStore.getState().pausedByCall.c1).toBeUndefined()
  })

  it('clearCall e reset limpam estado e timers', () => {
    send({ call_id: 'c1', earning: false, reason: 'afk' })
    send({ call_id: 'c2', earning: false, reason: 'muted' })
    useXpStatusStore.getState().clearCall('c1')
    expect(useXpStatusStore.getState().pausedByCall).toEqual({ c2: 'muted' })

    useXpStatusStore.getState().reset()
    expect(useXpStatusStore.getState().pausedByCall).toEqual({})
  })
})
