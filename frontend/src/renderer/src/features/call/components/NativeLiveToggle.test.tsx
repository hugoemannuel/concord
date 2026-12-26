import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const store = vi.hoisted(() => ({ state: {} as Record<string, unknown>, codec: 'auto' }))
vi.mock('../store/nativeLiveStore', () => ({
  useNativeLiveStore: (pick: (state: object) => unknown) => pick(store.state)
}))
vi.mock('../store/screenCodecStore', () => ({
  useScreenCodecStore: (pick: (state: object) => unknown) => pick({ preference: store.codec })
}))

import NativeLiveToggle from './NativeLiveToggle'

const LINUX = { available: true, auto: true, picker: false, encoders: [] }
const WINDOWS = { ...LINUX, picker: true }

describe('NativeLiveToggle', () => {
  const render = (picker: 'app' | 'system', availability: object, failed = false): string => {
    store.state = { pref: null, load: vi.fn(), setPref: vi.fn(), availability, failed }
    return renderToStaticMarkup(<NativeLiveToggle picker={picker} />)
  }

  // Regressão: no Linux com X11 o seletor é o do app, onde o motor não entra, e a chave não fazia nada.
  it('só aparece no seletor em que o motor nativo funciona', () => {
    expect(render('app', LINUX)).toBe('')
    expect(render('system', LINUX)).toContain('role="switch"')
    expect(render('app', WINDOWS)).toContain('aria-checked="true"')
    expect(render('system', WINDOWS)).toBe('')
  })

  // Regressão: a chave aparecia ligada e a live saía pelo Chromium.
  it('com VP8 escolhido, que o motor não faz no Windows: desligada e travada', () => {
    store.codec = 'vp8'
    expect(render('app', WINDOWS)).toMatch(/aria-checked="false".*disabled/)
    expect(render('system', LINUX)).toContain('aria-checked="true"')
    store.codec = 'auto'
  })

  it('sem o helper: nada', () => {
    expect(render('app', { ...WINDOWS, available: false })).toBe('')
  })

  it('o motor falhou nesta sessão: aparece desligada', () => {
    expect(render('app', WINDOWS, true)).toContain('aria-checked="false"')
  })
})
