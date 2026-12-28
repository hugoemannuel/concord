import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HeldScreens } from './screenHeld'

const stream = (name: string): MediaStream => ({ name }) as unknown as MediaStream

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('HeldScreens', () => {
  it('segura o stream enquanto a live some, e larga quando o novo chega', () => {
    const held = new HeldScreens(vi.fn())
    const before = { bia: stream('antes') }
    expect(held.fill(before)).toEqual(before)
    held.hold('bia', 5000)
    expect(held.fill({})).toEqual(before)
    const after = { bia: stream('depois') }
    expect(held.fill(after)).toEqual(after)
    expect(held.fill({})).toEqual({})
  })

  it('a antiga ainda na sala não conta como nova', () => {
    const held = new HeldScreens(vi.fn())
    const before = { bia: stream('antes') }
    held.fill(before)
    held.hold('bia', 5000)
    held.fill(before)
    expect(held.fill({})).toEqual(before)
  })

  it('a nova não veio: larga no prazo e avisa', () => {
    const expired = vi.fn()
    const held = new HeldScreens(expired)
    held.fill({ bia: stream('antes') })
    held.hold('bia', 5000)
    vi.advanceTimersByTime(5000)
    expect(expired).toHaveBeenCalledTimes(1)
    expect(held.fill({})).toEqual({})
  })

  it('holdMissing: só quem sumiu com imagem, uma vez, sem esticar o prazo', () => {
    const expired = vi.fn()
    const held = new HeldScreens(expired)
    const before = { bia: stream('b'), caio: stream('c') }
    held.fill(before)
    held.holdMissing({ caio: before.caio }, ['bia', 'caio', 'davi'], 5000)
    expect(held.users()).toEqual(['bia'])
    vi.advanceTimersByTime(4000)
    held.holdMissing({}, ['bia'], 5000)
    vi.advanceTimersByTime(1000)
    expect(expired).toHaveBeenCalledTimes(1)
    // O prazo já passou: a imagem dela é passado.
    held.holdMissing({}, ['bia'], 5000)
    expect(held.users()).toEqual([])
  })

  it('só segura quem ainda assisto', () => {
    const held = new HeldScreens(vi.fn())
    held.fill({ bia: stream('b'), caio: stream('c') })
    held.hold('bia', 5000)
    held.hold('caio', 5000)
    held.keepOnly(['caio'])
    expect(Object.keys(held.fill({}))).toEqual(['caio'])
    expect(held.users()).toEqual(['caio'])
  })

  it('sem imagem ainda, não há o que segurar', () => {
    const held = new HeldScreens(vi.fn())
    held.hold('bia', 5000)
    expect(held.fill({})).toEqual({})
  })
})
