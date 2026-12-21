import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyFavicon, readWebIcon, saveWebIcon, startWebAppIcon } from './webFavicon'

const svg = { type: 'image/svg+xml', href: '/favicon.svg' }
const png = { type: 'image/png', href: '/favicon-32.png' }
let storage: Record<string, string>
let onStorage: (e: { key: string | null; newValue: string | null }) => void

describe('favicon da aba', () => {
  beforeEach(() => {
    storage = {}
    svg.href = '/favicon.svg'
    png.href = '/favicon-32.png'
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage[k] ?? null,
      setItem: (k: string, v: string) => void (storage[k] = v)
    })
    vi.stubGlobal('document', { querySelectorAll: () => [svg, png] })
    vi.stubGlobal('window', { addEventListener: (_: string, fn: typeof onStorage) => (onStorage = fn) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('troca os dois links (SVG e PNG) pela variação', () => {
    applyFavicon('neon')
    expect(svg.href).toMatch(/neon.*svg/)
    expect(png.href).toMatch(/neon-32.*png/)
  })

  it('quem nunca escolheu fica com o favicon da página; a escolha volta ao abrir', () => {
    startWebAppIcon()
    expect(svg.href).toBe('/favicon.svg')
    saveWebIcon('gibi')
    expect(readWebIcon()).toBe('gibi')
    startWebAppIcon()
    expect(svg.href).toMatch(/gibi/)
  })

  it('trocou em outra aba: esta acompanha; valor estranho volta ao padrão', () => {
    startWebAppIcon()
    onStorage({ key: 'salinha-app-icon', newValue: 'papel' })
    expect(svg.href).toMatch(/papel/)
    onStorage({ key: 'outra', newValue: 'neon' })
    expect(svg.href).toMatch(/papel/)
    onStorage({ key: 'salinha-app-icon', newValue: 'javascript:1' })
    expect(svg.href).toMatch(/padrao/)
  })

  it('sem armazenamento, segue com o padrão', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      }
    })
    expect(readWebIcon()).toBe('padrao')
    expect(() => saveWebIcon('neon')).not.toThrow()
  })
})
