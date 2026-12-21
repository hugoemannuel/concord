import { beforeEach, describe, expect, it, vi } from 'vitest'

// Electron e o hook nativo são falsos: aqui se testa quando o hook liga, o que a
// janela recebe e o que solta a tecla.
const h = vi.hoisted(() => ({
  handlers: {} as Record<string, (...a: unknown[]) => unknown>,
  app: {} as Record<string, () => void>,
  power: {} as Record<string, () => void>,
  sent: [] as unknown[],
  hook: {
    listeners: {} as Record<string, ((e: unknown) => void)[]>,
    running: false,
    startFails: false
  }
}))

vi.mock('electron', () => ({
  app: { on: (event: string, fn: () => void) => void (h.app[event] = fn) },
  ipcMain: {
    handle: (channel: string, fn: (...a: unknown[]) => unknown) => void (h.handlers[channel] = fn)
  },
  powerMonitor: { on: (event: string, fn: () => void) => void (h.power[event] = fn) }
}))
vi.mock('uiohook-napi', () => ({
  uIOhook: {
    on: (event: string, fn: (e: unknown) => void) => void (h.hook.listeners[event] ??= []).push(fn),
    off: (event: string, fn: (e: unknown) => void): void => {
      h.hook.listeners[event] = (h.hook.listeners[event] ?? []).filter((f) => f !== fn)
    },
    start: (): void => {
      if (h.hook.startFails) throw new Error('sem permissão')
      h.hook.running = true
    },
    stop: () => void (h.hook.running = false)
  }
}))
vi.mock('../app/appLog', () => ({ appendLog: vi.fn() }))

const VC_V = 0x2f
const keyEvent = { keycode: VC_V, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }
const emit = (event: string, e: unknown = keyEvent): void =>
  (h.hook.listeners[event] ?? []).forEach((fn) => fn(e))

const sender = {
  send: (channel: string, down: unknown): void => {
    if (channel === 'push-to-talk:key') h.sent.push(down)
  }
}

async function setup(hookAllowed = true): Promise<(binding: unknown, from?: unknown) => Promise<unknown>> {
  vi.resetModules()
  const { setupPushToTalk } = await import('./pushToTalkHook')
  setupPushToTalk(() => ({ webContents: sender }) as never, hookAllowed)
  return (binding, from = sender) =>
    h.handlers['push-to-talk:set']({ sender: from }, binding) as Promise<unknown>
}

beforeEach(() => {
  h.sent.length = 0
  h.hook.listeners = {}
  h.hook.running = false
  h.hook.startFails = false
})

describe('apertar para falar no hook global', () => {
  it('liga com a tecla, avisa uma vez por toque e desliga sem ela', async () => {
    const set = await setup()
    expect(await set('V')).toBe('ok')
    expect(h.hook.running).toBe(true)
    emit('keydown')
    emit('keydown') // auto-repetição
    emit('keyup')
    expect(h.sent).toEqual([true, false])
    expect(await set(null)).toBe('off')
    expect(h.hook.running).toBe(false)
  })

  it('sem permissão para o hook: system', async () => {
    const set = await setup()
    h.hook.startFails = true
    expect(await set('V')).toBe('system')
  })

  it('no Mac sem permissão não tenta de novo a cada chamada (o sistema pediria toda vez)', async () => {
    const platform = Object.getOwnPropertyDescriptor(process, 'platform')!
    Object.defineProperty(process, 'platform', { ...platform, value: 'darwin' })
    try {
      const set = await setup()
      h.hook.startFails = true
      expect(await set('V')).toBe('system')
      h.hook.startFails = false
      await set(null)
      expect(await set('V')).toBe('system')
      expect(h.hook.running).toBe(false)
    } finally {
      Object.defineProperty(process, 'platform', platform)
    }
  })

  it('no Wayland o hook nem liga (perderia o soltar da tecla): system', async () => {
    const set = await setup(false)
    expect(await set('V')).toBe('system')
    expect(h.hook.running).toBe(false)
  })

  it('tecla que o hook não reconhece: key, e a tecla antiga para de valer', async () => {
    const set = await setup()
    await set('V')
    expect(await set(';')).toBe('key')
    expect(h.hook.running).toBe(false)
  })

  it('bloquear a tela ou suspender o PC com a tecla apertada solta a fala', async () => {
    const set = await setup()
    await set('V')
    emit('keydown')
    h.power['lock-screen']()
    expect(h.sent).toEqual([true, false])
    emit('keydown')
    h.power['suspend']()
    expect(h.sent).toEqual([true, false, true, false])
    h.power['suspend']()
    expect(h.sent).toHaveLength(4)
  })

  it('ignora outra janela e valor que não é atalho', async () => {
    const set = await setup()
    expect(await set('V', {})).toBe('off')
    expect(await set({ binding: 'V' })).toBe('off')
    expect(h.hook.running).toBe(false)
  })

  it('ao sair do app o hook para', async () => {
    const set = await setup()
    await set('V')
    h.app['before-quit']()
    expect(h.hook.running).toBe(false)
  })

  it('divide o hook com os atalhos globais: soltar um não desliga o outro', async () => {
    const set = await setup()
    const { holdInputHook, releaseInputHook } = await import('./inputHook')
    await set('V')
    await holdInputHook('outro', {})
    releaseInputHook('outro')
    expect(h.hook.running).toBe(true)
    emit('keydown')
    expect(h.sent).toEqual([true])
    await holdInputHook('outro', {})
    await set(null)
    expect(h.hook.running).toBe(true)
  })

  it('tirar a tecla enquanto o hook ainda carrega não o deixa ligado', async () => {
    const set = await setup()
    const first = set('V')
    const second = set(null)
    await Promise.all([first, second])
    expect(h.hook.running).toBe(false)
  })
})
