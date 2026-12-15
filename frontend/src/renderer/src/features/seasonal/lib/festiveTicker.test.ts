import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTicker } from './festiveTicker'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('relógio dos enfeites que passam de vez em quando', () => {
  it('dispara depois da primeira espera e remarca sozinho com a espera seguinte', () => {
    const delays = [1000, 5000, 3000]
    const onTick = vi.fn()
    const ticker = createTicker({ nextDelay: (first) => (first ? delays[0] : delays[onTick.mock.calls.length]), onTick })
    ticker.start()
    vi.advanceTimersByTime(999)
    expect(onTick).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(4999)
    expect(onTick).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(2)
    ticker.stop()
  })

  it('parar cancela o que estava marcado, e começar de novo volta à primeira espera', () => {
    const onTick = vi.fn()
    const nextDelay = vi.fn((first: boolean) => (first ? 1000 : 9000))
    const ticker = createTicker({ nextDelay, onTick })
    ticker.start()
    ticker.stop()
    vi.advanceTimersByTime(20000)
    expect(onTick).not.toHaveBeenCalled()
    ticker.start()
    expect(nextDelay).toHaveBeenLastCalledWith(true)
    vi.advanceTimersByTime(1000)
    expect(onTick).toHaveBeenCalledTimes(1)
    ticker.stop()
  })

  it('começar duas vezes não duplica os disparos', () => {
    const onTick = vi.fn()
    const ticker = createTicker({ nextDelay: () => 1000, onTick })
    ticker.start()
    ticker.start()
    vi.advanceTimersByTime(1000)
    expect(onTick).toHaveBeenCalledTimes(1)
    ticker.stop()
  })

  it('um disparo que lança erro não para o relógio', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onTick = vi.fn(() => {
      throw new Error('quebrou')
    })
    const ticker = createTicker({ nextDelay: () => 1000, onTick })
    ticker.start()
    vi.advanceTimersByTime(3000)
    expect(onTick).toHaveBeenCalledTimes(3)
    expect(logged).toHaveBeenCalledTimes(3)
    logged.mockRestore()
    ticker.stop()
  })
})
