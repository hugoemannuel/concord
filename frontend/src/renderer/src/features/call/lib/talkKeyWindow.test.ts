import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listenTalkKey, type TalkKeyEvents } from './talkKeyWindow'

class FakeElement {
  isContentEditable = false
  constructor(
    public tagName: string,
    public type = ''
  ) {}
}
vi.stubGlobal('HTMLElement', FakeElement)
const page = new FakeElement('BODY')
const input = new FakeElement('TEXTAREA')

const listeners = new Map<string, Set<(e: unknown) => void>>()
const target = {
  addEventListener: (type: string, fn: (e: unknown) => void): void => {
    if (!listeners.has(type)) listeners.set(type, new Set())
    listeners.get(type)!.add(fn)
  },
  removeEventListener: (type: string, fn: (e: unknown) => void): void => {
    listeners.get(type)?.delete(fn)
  }
} as unknown as Window

/** Dispara e diz se o app segurou a tecla (preventDefault). */
function fire(type: string, e: Record<string, unknown> = {}): boolean {
  const preventDefault = vi.fn()
  listeners.get(type)?.forEach((fn) => fn({ target: page, preventDefault, ...e }))
  return preventDefault.mock.calls.length > 0
}
const key = (code: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  key: code.replace(/^Key/, '').toLowerCase(),
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  repeat: false,
  ...extra
})

let log: string[] = []
const events: TalkKeyEvents = {
  down: () => log.push('down'),
  up: () => log.push('up'),
  blur: () => log.push('blur')
}
let stop: () => void
const listen = (binding: string, isMac = false): void => {
  stop = listenTalkKey(target, binding, isMac, events)
}

beforeEach(() => {
  listeners.clear()
  log = []
})

describe('listenTalkKey', () => {
  it('apertar e soltar, sem repetir o aviso com a tecla segurada', () => {
    listen('V')
    expect(fire('keydown', key('KeyV'))).toBe(true)
    fire('keydown', key('KeyV', { repeat: true }))
    fire('keydown', key('KeyV', { repeat: true }))
    fire('keyup', key('KeyV'))
    fire('keyup', key('KeyV'))
    expect(log).toEqual(['down', 'up'])
  })

  it('perder o foco com a tecla apertada solta', () => {
    listen('V')
    fire('keydown', key('KeyV'))
    fire('blur')
    expect(log).toEqual(['down', 'blur'])
    fire('blur')
    expect(log).toEqual(['down', 'blur'])
    fire('keydown', key('KeyV'))
    expect(log).toEqual(['down', 'blur', 'down'])
  })

  it('num campo de texto, tecla que escreve só escreve', () => {
    listen('V')
    expect(fire('keydown', key('KeyV', { target: input }))).toBe(false)
    expect(log).toEqual([])
  })

  it('já falando, clicar num campo de texto não faz a tecla escrever nele', () => {
    listen('V')
    fire('keydown', key('KeyV'))
    expect(fire('keydown', key('KeyV', { target: input, repeat: true }))).toBe(true)
    expect(log).toEqual(['down'])
  })

  it('num campo de texto, tecla que não escreve abre', () => {
    listen('F8')
    fire('keydown', key('F8', { target: input }))
    expect(log).toEqual(['down'])
  })

  it('modificador a mais abre, mas não segura a tecla (Ctrl+V continua do app)', () => {
    listen('V')
    expect(fire('keydown', key('KeyV', { ctrlKey: true }))).toBe(false)
    expect(log).toEqual(['down'])
  })

  it('combinação: exige o modificador e solta quando ele solta', () => {
    listen('Ctrl+Space')
    fire('keydown', key('Space', { key: ' ' }))
    expect(log).toEqual([])
    fire('keydown', key('Space', { key: ' ', ctrlKey: true }))
    fire('keyup', key('ControlLeft', { key: 'Control' }))
    expect(log).toEqual(['down', 'up'])
  })

  it('no Mac o Ctrl do atalho é o Cmd', () => {
    listen('Ctrl+Space', true)
    fire('keydown', key('Space', { key: ' ', metaKey: true }))
    fire('keyup', key('MetaLeft', { key: 'Meta' }))
    expect(log).toEqual(['down', 'up'])
  })

  it('no Mac, Cmd+tecla não prende aberto: o navegador não entrega o keyup dela', () => {
    listen('C', true)
    fire('keydown', key('KeyC', { metaKey: true }))
    fire('keyup', key('MetaLeft', { key: 'Meta' }))
    expect(log).toEqual(['down', 'up'])
  })

  it('com o foco num controle deslizante, rádio ou caixa de marcar, a tecla abre', () => {
    listen('V')
    for (const type of ['range', 'radio', 'checkbox']) {
      fire('keydown', key('KeyV', { target: new FakeElement('INPUT', type) }))
      fire('keyup', key('KeyV'))
    }
    expect(log).toEqual(['down', 'up', 'down', 'up', 'down', 'up'])
    fire('keydown', key('KeyV', { target: new FakeElement('INPUT', 'text') }))
    expect(log).toHaveLength(6)
  })

  it('soltar outra tecla não corta a fala', () => {
    listen('V')
    fire('keydown', key('KeyV'))
    fire('keyup', key('KeyW'))
    fire('keyup', key('ShiftLeft', { key: 'Shift' }))
    expect(log).toEqual(['down'])
  })

  it('botão lateral do mouse: abre, solta e não navega para trás', () => {
    listen('Mouse3')
    expect(fire('mousedown', { button: 3 })).toBe(true)
    expect(fire('mouseup', { button: 0 })).toBe(false)
    expect(fire('mouseup', { button: 3 })).toBe(true)
    expect(fire('auxclick', { button: 3 })).toBe(true)
    expect(log).toEqual(['down', 'up'])
  })

  it('outro botão ou outra tecla não abre', () => {
    listen('Mouse3')
    fire('mousedown', { button: 1 })
    fire('keydown', key('KeyV'))
    expect(log).toEqual([])
  })

  it('parar tira todos os ouvintes', () => {
    listen('V')
    stop()
    expect([...listeners.values()].every((set) => set.size === 0)).toBe(true)
  })
})
