import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Janela, chamada e hook do main falsos: aqui se testa a ligação inteira, do
// apertar da tecla até o estado que o portão do microfone lê.
const h = vi.hoisted(() => {
  const data = new Map<string, string>()
  const listeners = new Map<string, Set<(e: unknown) => void>>()
  const hook = {
    sets: [] as (string | null)[],
    status: 'ok' as string,
    key: (() => {}) as (down: boolean) => void
  }
  class FakeElement {
    isContentEditable = false
    constructor(public tagName: string) {}
  }
  vi.stubGlobal('HTMLElement', FakeElement)
  const doc = { focused: true, activeElement: null as unknown, hasFocus: () => doc.focused }
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k)
    },
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(fn)
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      listeners.get(type)?.delete(fn)
    }
  })
  const call = { status: 'idle', muted: false }
  const callSubs = new Set<() => void>()
  return { listeners, hook, FakeElement, doc, call, callSubs }
})
vi.mock('../store/callStore', () => ({
  useCallStore: {
    getState: () => h.call,
    subscribe: (fn: () => void) => {
      h.callSubs.add(fn)
      return () => h.callSubs.delete(fn)
    }
  }
}))

import { useKeybindStore } from '../../settings/store/keybindStore'
import { usePushToTalkStore } from '../store/pushToTalkStore'
import { useTalkKeyStore } from '../store/talkKeyStore'
import { startPushToTalk } from './pushToTalkStart'

const bridge = {
  set: vi.fn(async (binding: string | null) => {
    h.hook.sets.push(binding)
    return binding ? h.hook.status : 'off'
  }),
  onKey: (cb: (down: boolean) => void) => {
    h.hook.key = cb
    return () => {
      h.hook.key = () => {}
    }
  }
}

const setCall = (patch: Partial<typeof h.call>): void => {
  Object.assign(h.call, patch)
  h.callSubs.forEach((fn) => fn())
}
const fire = (type: string, code = 'KeyV'): void => {
  const e = { target: null, code, key: 'v', preventDefault: vi.fn(), repeat: false }
  h.listeners.get(type)?.forEach((fn) => fn(e))
}
const held = (): boolean => useTalkKeyStore.getState().held

let stop: () => void
const start = (desktop: boolean): void => {
  ;(window as { api?: unknown }).api = desktop ? { pushToTalk: bridge } : undefined
  stop = startPushToTalk()
}

beforeEach(() => {
  h.hook.sets = []
  h.hook.status = 'ok'
  h.doc.focused = true
  h.doc.activeElement = null
  h.call.status = 'idle'
  h.call.muted = false
  bridge.set.mockClear()
  usePushToTalkStore.setState({ mode: 'push', binding: 'V', releaseMs: 200 })
  useTalkKeyStore.setState({ held: false, open: false, hook: null, testing: false })
  useKeybindStore.setState({ recording: false })
})
afterEach(() => stop())

describe('startPushToTalk no navegador', () => {
  it('só escuta em chamada; a repetição não muda nada; soltar fecha', () => {
    start(false)
    fire('keydown')
    expect(held()).toBe(false)
    setCall({ status: 'active' })
    fire('keydown')
    fire('keydown')
    expect(held()).toBe(true)
    fire('keyup')
    expect(held()).toBe(false)
  })

  it('perder o foco com a tecla apertada solta a fala', () => {
    start(false)
    setCall({ status: 'active' })
    fire('keydown')
    fire('blur')
    expect(held()).toBe(false)
  })

  it('sair da chamada com a tecla apertada solta, e a próxima começa fechada', () => {
    start(false)
    setCall({ status: 'active' })
    fire('keydown')
    setCall({ status: 'idle' })
    expect(held()).toBe(false)
    setCall({ status: 'active' })
    expect(held()).toBe(false)
    fire('keyup')
    expect(held()).toBe(false)
  })

  it('trocar de modo ou de tecla no meio da chamada solta a tecla antiga', () => {
    start(false)
    setCall({ status: 'active' })
    fire('keydown')
    usePushToTalkStore.getState().setMode('voice')
    expect(held()).toBe(false)
    fire('keydown')
    expect(held()).toBe(false)
    usePushToTalkStore.getState().setMode('push')
    fire('keydown')
    expect(held()).toBe(true)
    usePushToTalkStore.getState().setBinding('F8')
    expect(held()).toBe(false)
  })

  it('a tela mostra aberto até o fim do atraso, e apertar de novo não a apaga', () => {
    vi.useFakeTimers()
    try {
      start(false)
      setCall({ status: 'active' })
      const open = (): boolean => useTalkKeyStore.getState().open
      fire('keydown')
      expect(open()).toBe(true)
      fire('keyup')
      vi.advanceTimersByTime(150)
      expect(open()).toBe(true)
      fire('keydown')
      vi.advanceTimersByTime(1000)
      expect(open()).toBe(true)
      fire('keyup')
      vi.advanceTimersByTime(200)
      expect(open()).toBe(false)
      fire('keydown')
      setCall({ status: 'idle' })
      expect(open()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('o mudo mudar no meio não solta nem aperta a tecla', () => {
    start(false)
    setCall({ status: 'active' })
    fire('keydown')
    setCall({ muted: true })
    expect(held()).toBe(true)
    fire('keyup')
    setCall({ muted: false })
    expect(held()).toBe(false)
  })

  it('gravando um atalho a tecla é da gravação', () => {
    start(false)
    setCall({ status: 'active' })
    fire('keydown')
    useKeybindStore.getState().setRecording(true)
    expect(held()).toBe(false)
    fire('keydown')
    expect(held()).toBe(false)
  })

  it('testando nas configurações escuta mesmo fora de chamada', () => {
    start(false)
    useTalkKeyStore.setState({ testing: true })
    fire('keydown')
    expect(held()).toBe(true)
    useTalkKeyStore.setState({ testing: false })
    expect(held()).toBe(false)
  })
})

describe('startPushToTalk no desktop', () => {
  it('liga o hook só com a chamada e desliga ao sair', async () => {
    start(true)
    expect(h.hook.sets).toEqual([null])
    setCall({ status: 'active' })
    await vi.waitFor(() => expect(useTalkKeyStore.getState().hook).toBe('ok'))
    setCall({ status: 'idle' })
    expect(h.hook.sets).toEqual([null, 'V', null])
  })

  it('com o jogo na frente a tecla vem do hook, e perder o foco não corta', () => {
    start(true)
    setCall({ status: 'active' })
    fire('keydown')
    h.hook.key(true)
    fire('blur')
    expect(held()).toBe(true)
    h.hook.key(false)
    expect(held()).toBe(false)
  })

  it('o hook não vê o soltar (janela de administrador): soltar na janela fecha', () => {
    start(true)
    setCall({ status: 'active' })
    h.hook.key(true)
    fire('keydown')
    fire('keyup')
    expect(held()).toBe(false)
  })

  it('escrevendo no chat, a tecla que escreve não abre pelo hook; fora da janela abre', () => {
    start(true)
    setCall({ status: 'active' })
    h.doc.activeElement = new h.FakeElement('TEXTAREA')
    h.hook.key(true)
    expect(held()).toBe(false)
    h.hook.key(false)
    h.doc.focused = false
    h.hook.key(true)
    expect(held()).toBe(true)
  })

  it('aviso atrasado do hook depois de sair da chamada não abre nada', () => {
    start(true)
    setCall({ status: 'active' })
    setCall({ status: 'idle' })
    h.hook.key(true)
    expect(held()).toBe(false)
  })

  it('resposta velha do hook não vale para a tecla nova', async () => {
    start(true)
    let answer: (status: string) => void = () => {}
    bridge.set.mockImplementationOnce(() => new Promise<string>((r) => (answer = r)))
    setCall({ status: 'active' })
    usePushToTalkStore.getState().setBinding('F8')
    await vi.waitFor(() => expect(useTalkKeyStore.getState().hook).toBe('ok'))
    answer('system')
    await Promise.resolve()
    expect(useTalkKeyStore.getState().hook).toBe('ok')
  })

  it('o main sem resposta conta como sem hook', async () => {
    start(true)
    bridge.set.mockRejectedValueOnce(new Error('sem canal'))
    setCall({ status: 'active' })
    await vi.waitFor(() => expect(useTalkKeyStore.getState().hook).toBe('system'))
  })
})
