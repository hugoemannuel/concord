import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { captureBinding } from './captureBinding'

class FakeElement {
  constructor(private readonly insideField = false) {}
  closest(): FakeElement | null {
    return this.insideField ? this : null
  }
}

/** window falso: guarda os ouvintes e deixa disparar um evento. */
function fakeWindow(): {
  target: Parameters<typeof captureBinding>[0]
  fire: (type: string, e: Record<string, unknown>) => ReturnType<typeof vi.fn>
  count: () => number
} {
  const listeners = new Map<string, ((e: unknown) => void)[]>()
  const target = {
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      listeners.set(type, [...(listeners.get(type) ?? []), fn])
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      listeners.set(type, (listeners.get(type) ?? []).filter((f) => f !== fn))
    }
  }
  return {
    target: target as never,
    fire: (type, e) => {
      const preventDefault = vi.fn()
      for (const fn of listeners.get(type) ?? []) fn({ preventDefault, stopPropagation: vi.fn(), ...e })
      return preventDefault
    },
    count: () => [...listeners.values()].flat().length
  }
}

const key = (code: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  key: code,
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  repeat: false,
  ...extra
})

beforeEach(() => void vi.stubGlobal('Element', FakeElement))
afterEach(() => void vi.unstubAllGlobals())

describe('captureBinding', () => {
  it('a próxima tecla vira o atalho e não chega ao resto do app', () => {
    const w = fakeWindow()
    const onDone = vi.fn()
    captureBinding(w.target, false, onDone)
    expect(w.fire('keydown', key('F8'))).toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledWith({ binding: 'F8', error: undefined })
  })

  it('só modificador ou tecla já segurada: espera', () => {
    const w = fakeWindow()
    const onDone = vi.fn()
    captureBinding(w.target, false, onDone)
    w.fire('keydown', key('ControlLeft', { key: 'Control', ctrlKey: true }))
    w.fire('keydown', key('Enter', { repeat: true }))
    expect(onDone).not.toHaveBeenCalled()
  })

  it('Esc cancela; Esc com modificador avisa', () => {
    const w = fakeWindow()
    const onDone = vi.fn()
    captureBinding(w.target, false, onDone)
    w.fire('keydown', key('Escape'))
    expect(onDone).toHaveBeenLastCalledWith({ binding: undefined, error: undefined })
    w.fire('keydown', key('Escape', { ctrlKey: true }))
    expect(onDone.mock.lastCall?.[0].error).toBeTruthy()
  })

  it('botão lateral vira o atalho e o voltar do navegador é engolido', () => {
    const w = fakeWindow()
    const onDone = vi.fn()
    captureBinding(w.target, false, onDone)
    w.fire('mousedown', { button: 3, target: new FakeElement() })
    expect(onDone).toHaveBeenCalledWith({ binding: 'Mouse3' })
    expect(w.fire('mouseup', { button: 3 })).toHaveBeenCalled()
  })

  it('clique com o esquerdo cancela, menos em cima do próprio campo', () => {
    const w = fakeWindow()
    const onDone = vi.fn()
    captureBinding(w.target, false, onDone)
    w.fire('mousedown', { button: 0, target: new FakeElement(true) })
    expect(onDone).not.toHaveBeenCalled()
    w.fire('mousedown', { button: 0, target: new FakeElement() })
    expect(onDone).toHaveBeenCalledWith({})
  })

  it('parar tira os ouvintes', () => {
    const w = fakeWindow()
    const stop = captureBinding(w.target, false, vi.fn())
    expect(w.count()).toBe(2)
    stop()
    expect(w.count()).toBe(0)
  })
})
