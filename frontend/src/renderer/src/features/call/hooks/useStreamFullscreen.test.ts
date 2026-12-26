import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Harness mínimo de hooks (sem DOM simulado): estado e efeitos por posição.
const react = vi.hoisted(() => {
  type Effect = { deps: unknown[]; cleanup: (() => void) | void }
  const h = {
    slots: [] as unknown[],
    cursor: 0,
    pending: [] as (() => void)[],
    /** O elemento do tile, que o React poria no ref. */
    el: null as unknown
  }
  const slot = <T>(init: () => T): [T, number] => {
    const i = h.cursor++
    if (!(i in h.slots)) h.slots[i] = init()
    return [h.slots[i] as T, i]
  }
  return {
    h,
    api: {
      useRef: () => slot(() => ({ current: h.el }))[0],
      useCallback: (fn: unknown) => fn,
      useState: (value: unknown) => {
        const [state, i] = slot(() => value)
        return [state, (next: unknown) => (h.slots[i] = next)]
      },
      useEffect: (run: () => (() => void) | void, deps: unknown[]) => {
        const [, i] = slot<Effect | null>(() => null)
        h.pending.push(() => {
          const last = h.slots[i] as Effect | null
          if (last && last.deps.every((d, n) => d === deps[n])) return
          last?.cleanup?.()
          h.slots[i] = { deps, cleanup: run() }
        })
      }
    },
    /** Um render, com os efeitos no fim. */
    render: <T>(hook: () => T): T => {
      h.cursor = 0
      h.pending = []
      const result = hook()
      h.pending.forEach((run) => run())
      return result
    },
    unmount: () =>
      h.slots.forEach((s) => (s as Effect | null)?.cleanup && (s as Effect).cleanup?.())
  }
})
vi.mock('react', () => react.api)

import { useStreamFullscreen } from './useStreamFullscreen'

type Hook = ReturnType<typeof useStreamFullscreen>
let el: HTMLElement
let attrs: Set<string>

const render = (enabled = true): Hook => react.render(() => useStreamFullscreen(enabled))

beforeEach(() => {
  react.h.slots = []
  attrs = new Set()
  // iPhone: o tile não tem requestFullscreen (só o <video> tem o dele).
  el = {
    setAttribute: (name: string) => attrs.add(name),
    removeAttribute: (name: string) => attrs.delete(name)
  } as unknown as HTMLElement
  react.h.el = el
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('window', new EventTarget())
})
afterEach(() => {
  react.unmount()
  vi.unstubAllGlobals()
})

describe('useStreamFullscreen no iPhone', () => {
  it('o botão entra, mostra que está em tela cheia, e sai', () => {
    const hook = render()
    expect(hook.active).toBe(false)
    hook.toggle()
    expect(render().active).toBe(true)
    render().toggle()
    expect(render().active).toBe(false)
    expect(attrs.size).toBe(0)
  })

  it('a transmissão acabou: sai, e não volta sozinha se ela recomeçar', () => {
    render().toggle()
    expect(render(false).active).toBe(false)
    expect(attrs.size).toBe(0)
    expect(render(true).active).toBe(false)
  })

  it('sem vídeo o botão não entra; desmontar em tela cheia sai', () => {
    render(false).toggle()
    expect(attrs.size).toBe(0)
    render(true).toggle()
    expect(attrs.size).toBeGreaterThan(0)
    react.unmount()
    expect(attrs.size).toBe(0)
  })
})

describe('useStreamFullscreen com a API do navegador', () => {
  it('segue o evento do navegador, sem marcar o tile', () => {
    const requestFullscreen = vi.fn(async () => {})
    Object.assign(el, { requestFullscreen })
    render().toggle()
    expect(requestFullscreen).toHaveBeenCalledOnce()
    expect(render().active).toBe(false)
    Object.assign(document, { fullscreenElement: el })
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(render().active).toBe(true)
    expect(attrs.size).toBe(0)
  })
})
