import { afterEach, describe, expect, it, vi } from 'vitest'
import { burstOrigin, burstPieces, burstPoint } from './superBurst'

const box = (left: number, top: number, right: number, bottom: number): DOMRect =>
  ({ left, top, right, bottom }) as DOMRect

describe('burstPoint', () => {
  const view = [box(0, 0, 1280, 720), box(50, 50, 900, 600)]
  const chip = box(100, 200, 140, 228)

  it('chip à vista: o meio dele', () => {
    expect(burstPoint(chip, box(50, 150, 900, 240), view)).toEqual({ x: 120, y: 214 })
  })

  // Regressão: na última mensagem o primeiro chip nasce abaixo da dobra e a animação não aparecia.
  it('mensagem à vista com o chip logo abaixo da dobra: nasce na borda', () => {
    expect(burstPoint(box(100, 602, 140, 630), box(50, 560, 900, 634), view)).toEqual({ x: 120, y: 600 })
  })

  it('mensagem fora da lista, ou chip muito longe da borda: nada', () => {
    expect(burstPoint(box(100, 20, 140, 48), box(50, 0, 900, 50), view)).toBeNull()
    expect(burstPoint(box(100, 900, 140, 928), box(50, 100, 900, 940), view)).toBeNull()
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

  function page(chips: unknown[], row: DOMRect): void {
    vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 720 })
    vi.stubGlobal('getComputedStyle', () => ({ overflowY: 'auto' }))
    vi.stubGlobal('document', {
      getElementById: (id: string) =>
        id === 'msg-m1'
          ? { querySelectorAll: () => chips, getBoundingClientRect: () => row }
          : null
    })
  }

  it('acha o chip do emoji na mensagem', () => {
    page([chipAt('👍', 200), chipAt('🔥', 300)], box(0, 150, 800, 340))
    expect(burstOrigin('m1', '🔥')).toEqual({ x: 30, y: 314 })
  })

  it('fora da área que rola, sem o chip ou sem a mensagem: nada', () => {
    page([chipAt('🔥', 40)], box(0, 0, 800, 90))
    expect(burstOrigin('m1', '🔥')).toBeNull()
    expect(burstOrigin('m1', '👍')).toBeNull()
    expect(burstOrigin('m2', '🔥')).toBeNull()
  })
})
