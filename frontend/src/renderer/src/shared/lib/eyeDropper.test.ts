import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eyeDropperSupported, pickScreenColor } from './eyeDropper'

type Win = { EyeDropper?: unknown }
let win: Win = {}

beforeEach(() => {
  win = {}
  vi.stubGlobal('window', win)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

function fakeDropper(open: () => Promise<{ sRGBHex: string }>): void {
  win.EyeDropper = vi.fn(function EyeDropper(this: { open: typeof open }) {
    this.open = open
  })
}

describe('eyeDropper', () => {
  it('sem a API (Firefox, Safari, Android) não há conta-gotas', async () => {
    expect(eyeDropperSupported()).toBe(false)
    expect(await pickScreenColor()).toBeNull()
  })

  it('devolve a cor escolhida em #rrggbb', async () => {
    fakeDropper(() => Promise.resolve({ sRGBHex: '#A1B2C3' }))
    expect(eyeDropperSupported()).toBe(true)
    expect(await pickScreenColor()).toBe('#a1b2c3')
  })

  it('aceita a cor em rgb() (alguns navegadores devolvem assim)', async () => {
    fakeDropper(() => Promise.resolve({ sRGBHex: 'rgb(255, 0, 16)' }))
    expect(await pickScreenColor()).toBe('#ff0010')
  })

  it('Esc (ou erro) não escolhe nada', async () => {
    fakeDropper(() => Promise.reject(new DOMException('cancelado', 'AbortError')))
    expect(await pickScreenColor()).toBeNull()
  })

  it('valor estranho não passa', async () => {
    fakeDropper(() => Promise.resolve({ sRGBHex: 'url(x)' }))
    expect(await pickScreenColor()).toBeNull()
  })
})
