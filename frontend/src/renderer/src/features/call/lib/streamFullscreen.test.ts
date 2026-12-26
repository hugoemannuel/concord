import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  enterFullscreen,
  exitFullscreen,
  fullscreenElement,
  onFullscreenChange
} from './streamFullscreen'

/** O tile: um elemento só com o que o navegador simulado tiver. */
class FakeTile {
  attrs = new Map<string, string>()
  onTop = false
  setAttribute = (name: string, value: string): void => void this.attrs.set(name, value)
  removeAttribute = (name: string): void => {
    this.attrs.delete(name)
    // Como no navegador: sem o atributo, o popover sai da camada de cima.
    if (name === 'popover') this.onTop = false
  }
  constructor(api: Record<string, unknown> = {}) {
    Object.assign(this, api)
  }
}
const tile = (api?: Record<string, unknown>): HTMLElement & FakeTile =>
  new FakeTile(api) as unknown as HTMLElement & FakeTile
/** Safari 17+: o tile sobe para a camada de cima. */
const tileWithPopover = (): HTMLElement & FakeTile => {
  const el = tile()
  Object.assign(el, {
    showPopover: () => {
      if (el.attrs.get('popover') !== 'manual') throw new Error('NotSupportedError')
      el.onTop = true
    }
  })
  return el
}

let doc: EventTarget & Record<string, unknown>
let win: EventTarget
const press = (key: string): Event => {
  const e = Object.assign(new Event('keydown', { cancelable: true }), { key })
  win.dispatchEvent(e)
  return e
}

beforeEach(() => {
  doc = new EventTarget() as typeof doc
  win = new EventTarget()
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', win)
})
afterEach(() => vi.unstubAllGlobals())

describe('com a Fullscreen API do navegador', () => {
  it('pede e solta pela API padrão, sem mexer no elemento', () => {
    const el = tile({ requestFullscreen: vi.fn(async () => {}) })
    doc.exitFullscreen = vi.fn(async () => {})
    enterFullscreen(el)
    expect(el.requestFullscreen).toHaveBeenCalledOnce()
    expect(el.attrs.size).toBe(0)

    doc.fullscreenElement = el
    expect(fullscreenElement()).toBe(el)
    exitFullscreen(el)
    expect(doc.exitFullscreen).toHaveBeenCalledOnce()
  })

  it('não sai da tela cheia de outro elemento', () => {
    doc.exitFullscreen = vi.fn(async () => {})
    doc.fullscreenElement = tile()
    exitFullscreen(tile())
    expect(doc.exitFullscreen).not.toHaveBeenCalled()
  })

  it('pedido recusado não vira erro solto', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    enterFullscreen(tile({ requestFullscreen: () => Promise.reject(new TypeError('negado')) }))
    await new Promise((r) => setTimeout(r, 5))
    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
    expect(fullscreenElement()).toBeNull()
  })

  it('Safari antigo: usa o prefixo webkit, que não devolve promessa', () => {
    const el = tile({ webkitRequestFullscreen: vi.fn() })
    doc.webkitExitFullscreen = vi.fn()
    enterFullscreen(el)
    expect(el.attrs.size).toBe(0)

    doc.webkitFullscreenElement = el
    expect(fullscreenElement()).toBe(el)
    exitFullscreen(el)
    expect(doc.webkitExitFullscreen).toHaveBeenCalledOnce()
  })

  it('avisa a mudança pelos eventos com e sem prefixo, até parar de escutar', () => {
    const onChange = vi.fn()
    const stop = onFullscreenChange(onChange)
    doc.dispatchEvent(new Event('fullscreenchange'))
    doc.dispatchEvent(new Event('webkitfullscreenchange'))
    expect(onChange).toHaveBeenCalledTimes(2)
    stop()
    doc.dispatchEvent(new Event('fullscreenchange'))
    expect(onChange).toHaveBeenCalledTimes(2)
  })
})

describe('iPhone: sem Fullscreen API fora do <video>', () => {
  it('entra, avisa e sai cobrindo a janela com o próprio tile', () => {
    const el = tileWithPopover()
    const seen: (Element | null)[] = []
    const stop = onFullscreenChange(() => seen.push(fullscreenElement()))

    enterFullscreen(el)
    expect(el.onTop).toBe(true)
    // O CSS que cobre a janela e o gesto que voltaria para a lista de canais.
    expect([...el.attrs.keys()].sort()).toEqual(['data-no-swipe', 'data-tela-cheia', 'popover'])

    exitFullscreen(el)
    expect(el.onTop).toBe(false)
    expect(el.attrs.size).toBe(0)
    expect(seen).toEqual([el, null])
    stop()
  })

  it('iOS sem popover: não marca o atributo que esconderia o tile', () => {
    const el = tile()
    enterFullscreen(el)
    expect(el.attrs.has('data-tela-cheia')).toBe(true)
    expect(el.attrs.has('popover')).toBe(false)
    exitFullscreen(el)
  })

  it('Esc (teclado ligado ao iPhone) sai e não chega ao resto do app; outra tecla passa', () => {
    const el = tileWithPopover()
    enterFullscreen(el)
    expect(press('a').defaultPrevented).toBe(false)
    expect(fullscreenElement()).toBe(el)
    expect(press('Escape').defaultPrevented).toBe(true)
    expect(fullscreenElement()).toBeNull()
    expect(press('Escape').defaultPrevented).toBe(false)
  })

  it('outro tile que entra tira o primeiro', () => {
    const first = tileWithPopover()
    const second = tileWithPopover()
    enterFullscreen(first)
    enterFullscreen(second)
    expect(first.attrs.size).toBe(0)
    expect(fullscreenElement()).toBe(second)
    exitFullscreen(first)
    expect(fullscreenElement()).toBe(second)
    exitFullscreen(second)
  })
})
