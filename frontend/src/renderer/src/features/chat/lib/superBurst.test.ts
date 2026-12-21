import { afterEach, describe, expect, it, vi } from 'vitest'
import { burstOrigin, burstPieces, visibleCenter } from './superBurst'

const box = (left: number, top: number, right: number, bottom: number): DOMRect =>
  ({ left, top, right, bottom }) as DOMRect

describe('visibleCenter', () => {
  const chip = box(100, 200, 140, 228)

  it('chip dentro da lista e da janela: o meio dele', () => {
    expect(visibleCenter(chip, [box(0, 0, 1280, 720), box(50, 50, 900, 600)])).toEqual({ x: 120, y: 214 })
  })

  it('rolou para fora da lista: nada', () => {
    expect(visibleCenter(chip, [box(0, 0, 1280, 720), box(50, 300, 900, 600)])).toBeNull()
  })
})

describe('burstPieces', () => {
  it('abre para os dois lados, puxado para cima', () => {
    const pieces = burstPieces()
    expect(pieces).toHaveLength(10)
    expect(Math.min(...pieces.map((p) => p.x))).toBeLessThan(-50)
    expect(Math.max(...pieces.map((p) => p.x))).toBeGreaterThan(50)
    expect(pieces.reduce((sum, p) => sum + p.y, 0)).toBeLessThan(0)
  })
})

describe('burstOrigin', () => {
  afterEach(() => vi.unstubAllGlobals())

  const list = { parentElement: null, getBoundingClientRect: () => box(0, 100, 800, 600) }
  const chipAt = (emoji: string, top: number): unknown => ({
    dataset: { reaction: emoji },
    parentElement: list,
    getBoundingClientRect: () => box(10, top, 50, top + 28)
  })

  function page(chips: unknown[]): void {
    vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 720 })
    vi.stubGlobal('getComputedStyle', () => ({ overflowY: 'auto' }))
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'msg-m1' ? { querySelectorAll: () => chips } : null)
    })
  }

  it('acha o chip do emoji na mensagem', () => {
    page([chipAt('👍', 200), chipAt('🔥', 300)])
    expect(burstOrigin('m1', '🔥')).toEqual({ x: 30, y: 314 })
  })

  it('fora da área que rola, sem o chip ou sem a mensagem: nada', () => {
    page([chipAt('🔥', 40)])
    expect(burstOrigin('m1', '🔥')).toBeNull()
    expect(burstOrigin('m1', '👍')).toBeNull()
    expect(burstOrigin('m2', '🔥')).toBeNull()
  })
})
