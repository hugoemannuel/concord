import { afterEach, describe, expect, it, vi } from 'vitest'
import { chunkRows, isNear, placeholderHeight, rowStep, watchNear } from './nearView'

const box = (top: number, bottom: number): DOMRect => ({ top, bottom }) as DOMRect

afterEach(() => vi.unstubAllGlobals())

describe('chunkRows', () => {
  it('parte a lista em pedaços, na mesma ordem e sem perder ninguém', () => {
    expect(chunkRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(chunkRows([], 20)).toEqual([])
  })
})

describe('isNear', () => {
  it('conta a folga antes e depois da área visível', () => {
    const view = box(100, 500)
    expect(isNear(box(520, 600), view, 0)).toBe(false)
    expect(isNear(box(520, 600), view, 50)).toBe(true)
    expect(isNear(box(0, 40), view, 50)).toBe(false)
    expect(isNear(box(0, 60), view, 50)).toBe(true)
  })
})

describe('altura guardada', () => {
  it('a altura do pedaço vazio é a das linhas mais os vãos entre elas', () => {
    expect(placeholderHeight(3, 48, 4)).toBe(140)
    expect(placeholderHeight(0, 48, 4)).toBe(0)
  })

  it('mede a linha pelo pedaço montado; vazio não diz nada', () => {
    expect(rowStep({ offsetHeight: 140, childElementCount: 3 }, 4)).toBe(48)
    expect(rowStep({ offsetHeight: 140, childElementCount: 0 }, 4)).toBeNull()
  })
})

describe('watchNear', () => {
  function setup(rect: DOMRect): { fire: (visible: boolean[]) => void; stop: () => void; seen: boolean[]; options: unknown; disconnect: ReturnType<typeof vi.fn> } {
    const disconnect = vi.fn()
    let fire: (visible: boolean[]) => void = () => {}
    let options: unknown
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void, opts: unknown) {
        fire = (visible) => cb(visible.map((isIntersecting) => ({ isIntersecting })))
        options = opts
      }
      observe = vi.fn()
      disconnect = disconnect
    })
    vi.stubGlobal('getComputedStyle', () => ({ overflowY: 'auto' }))
    const root = { getBoundingClientRect: () => box(0, 400) }
    const el = { parentElement: root, getBoundingClientRect: () => rect } as unknown as Element
    const seen: boolean[] = []
    const stop = watchNear(el, (near) => seen.push(near), 100)
    return { fire: (v) => fire(v), stop, seen, options, disconnect }
  }

  it('responde na hora, antes de desenhar, e depois a cada mudança', () => {
    const w = setup(box(450, 900))
    expect(w.seen).toEqual([true])
    w.fire([true, false])
    expect(w.seen).toEqual([true, false])
    expect(w.options).toMatchObject({ rootMargin: '100px 0px' })
    w.stop()
    expect(w.disconnect).toHaveBeenCalledOnce()
  })

  it('longe da tela, começa vazio', () => {
    expect(setup(box(9000, 9900)).seen).toEqual([false])
  })
})
