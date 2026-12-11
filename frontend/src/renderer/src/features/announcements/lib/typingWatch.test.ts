import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QUIET_MS, watchTyping } from './typingWatch'

const key = (target: object): Event => {
  const e = new Event('keydown')
  Object.defineProperty(e, 'target', { value: target })
  return e
}
const field = { closest: () => ({}) }
const page = { closest: () => null }

describe('watchTyping', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('digitando até ficar um tempo sem tecla; cada tecla recomeça a espera', () => {
    const win = new EventTarget()
    const onChange = vi.fn()
    watchTyping(win, onChange)
    win.dispatchEvent(key(field))
    expect(onChange).toHaveBeenLastCalledWith(true)
    vi.advanceTimersByTime(QUIET_MS - 1)
    win.dispatchEvent(key(field))
    vi.advanceTimersByTime(QUIET_MS - 1)
    expect(onChange).not.toHaveBeenCalledWith(false)
    vi.advanceTimersByTime(1)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('tecla fora de um campo não conta, nem depois de desligar', () => {
    const win = new EventTarget()
    const onChange = vi.fn()
    const stop = watchTyping(win, onChange)
    win.dispatchEvent(key(page))
    win.dispatchEvent(key({}))
    stop()
    win.dispatchEvent(key(field))
    expect(onChange).not.toHaveBeenCalled()
  })
})
