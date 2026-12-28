import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBurst } from './burst'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createBurst', () => {
  it('o primeiro aviso vale na hora; a rajada que vem atrás, junta', () => {
    const apply = vi.fn()
    const push = createBurst<string>(apply, 250)
    push('ana', 'online')
    expect(apply).toHaveBeenLastCalledWith({ ana: 'online' })
    for (let i = 0; i < 300; i++) push(`p${i}`, 'online')
    push('p0', 'offline') // o mais novo de cada pessoa ganha
    expect(apply).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(250)
    expect(apply).toHaveBeenCalledTimes(2)
    expect(Object.keys(apply.mock.calls[1][0])).toHaveLength(300)
    expect(apply.mock.calls[1][0].p0).toBe('offline')
  })

  it('enquanto a rajada dura, no máximo um por intervalo; depois volta a valer na hora', () => {
    const apply = vi.fn()
    const push = createBurst<string>(apply, 250)
    for (let ms = 0; ms < 1000; ms += 10) {
      push(`p${ms}`, 'online')
      vi.advanceTimersByTime(10)
    }
    expect(apply).toHaveBeenCalledTimes(5)
    vi.advanceTimersByTime(1000)
    const before = apply.mock.calls.length
    push('ana', 'offline')
    expect(apply).toHaveBeenCalledTimes(before + 1)
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(250)
    expect(vi.getTimerCount()).toBe(0)
  })
})
