import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/dados' } }))

import { captureBorderPrefPath, parseHideCaptureBorder } from './captureBorderPref'

describe('parseHideCaptureBorder', () => {
  it('só retorna true quando hideBorder for estritamente true', () => {
    expect(parseHideCaptureBorder({ hideBorder: true })).toBe(true)
    expect(parseHideCaptureBorder({ hideBorder: false })).toBe(false)
    expect(parseHideCaptureBorder({ hideBorder: 'true' })).toBe(false)
    expect(parseHideCaptureBorder({ hideBorder: 1 })).toBe(false)
    expect(parseHideCaptureBorder({})).toBe(false)
    expect(parseHideCaptureBorder(null)).toBe(false)
    expect(parseHideCaptureBorder('lixo')).toBe(false)
  })
})

describe('captureBorderPrefPath', () => {
  it('fica na pasta Concord junto das demais preferências lidas antes do ready', () => {
    expect(captureBorderPrefPath().replace(/\\/g, '/')).toBe(
      '/dados/Concord/screen-capture-border.json'
    )
  })
})
