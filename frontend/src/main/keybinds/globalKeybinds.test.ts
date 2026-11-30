import { beforeEach, describe, expect, it, vi } from 'vitest'

// globalShortcut, ipcMain e o hook (uiohook-napi) são falsos: aqui não há
// sistema de verdade. O que se testa é a ligação: quem registra o quê, o hook
// só ligado quando precisa e o status de cada ação.
const h = vi.hoisted(() => ({
  shortcuts: new Map<string, () => void>(),
  taken: new Set<string>(),
  handlers: {} as Record<string, (...a: unknown[]) => unknown>,
  appHandlers: {} as Record<string, () => void>,
  sent: [] as [string, unknown][],
  hook: {
    listeners: {} as Record<string, ((e: unknown) => void)[]>,
    running: false,
    startFails: false,
    starts: 0
  }
}))

vi.mock('electron', () => {
  const sender = {
    send: (channel: string, payload: unknown): void => void h.sent.push([channel, payload])
  }
  return {
    app: { on: (event: string, fn: () => void) => void (h.appHandlers[event] = fn) },
    ipcMain: {
      handle: (channel: string, fn: (...a: unknown[]) => unknown) => void (h.handlers[channel] = fn),
      on: (channel: string, fn: (...a: unknown[]) => unknown) => void (h.handlers[channel] = fn)
    },
    globalShortcut: {
      register: (accelerator: string, fn: () => void): boolean => {
        if (h.taken.has(accelerator)) return false
        h.shortcuts.set(accelerator, fn)
        return true
      },
      unregister: (accelerator: string): void => void h.shortcuts.delete(accelerator)
    },
    __sender: sender
  }
})

vi.mock('uiohook-napi', () => ({
  uIOhook: {
    on: (event: string, fn: (e: unknown) => void): void => {
      ;(h.hook.listeners[event] ??= []).push(fn)
    },
    off: (event: string, fn: (e: unknown) => void): void => {
      h.hook.listeners[event] = (h.hook.listeners[event] ?? []).filter((f) => f !== fn)
    },
    start: (): void => {
      if (h.hook.startFails) throw new Error('sem permissão')
      h.hook.running = true
      h.hook.starts++
    },
    stop: (): void => void (h.hook.running = false)
  }
}))

vi.mock('../app/appLog', () => ({ appendLog: vi.fn() }))

const VC_DELETE = 0x0e53
const keyEvent = (keycode: number, mods: Record<string, boolean> = {}): unknown => ({
  keycode,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods
})

async function setup(): Promise<{ sender: { send: (c: string, p: unknown) => void } }> {
  vi.resetModules()
  const electron = (await import('electron')) as unknown as {
    __sender: { send: (c: string, p: unknown) => void }
  }
  const { setupGlobalKeybinds } = await import('./globalKeybinds')
  const sender = electron.__sender
  setupGlobalKeybinds(() => ({ webContents: sender }) as never)
  return { sender }
}

const setGlobal = (sender: unknown, list: unknown): Promise<Record<string, string>> =>
  h.handlers['keybinds:set-global']({ sender }, list) as Promise<Record<string, string>>

const emit = (event: string, e: unknown): void => {
  for (const fn of h.hook.listeners[event] ?? []) fn(e)
}
const fired = (): unknown[] => h.sent.filter(([c]) => c === 'keybinds:fire').map(([, id]) => id)

beforeEach(() => {
  h.shortcuts.clear()
  h.taken.clear()
  h.sent.length = 0
  h.hook.listeners = {}
  h.hook.running = false
  h.hook.startFails = false
  h.hook.starts = 0
})

describe('atalhos globais', () => {
  it('combinação com Ctrl vai para o globalShortcut, sem ligar o hook', async () => {
    const { sender } = await setup()
    const result = await setGlobal(sender, [{ id: 'toggleMute', binding: 'Ctrl+Shift+M' }])
    expect(result).toEqual({ toggleMute: 'ok' })
    expect([...h.shortcuts.keys()]).toEqual(['CommandOrControl+Shift+M'])
    expect(h.hook.running).toBe(false)
    h.shortcuts.get('CommandOrControl+Shift+M')?.()
    expect(fired()).toEqual(['toggleMute'])
  })

  it('combinação já em uso por outro programa: taken', async () => {
    const { sender } = await setup()
    h.taken.add('CommandOrControl+Shift+M')
    expect(await setGlobal(sender, [{ id: 'toggleMute', binding: 'Ctrl+Shift+M' }])).toEqual({
      toggleMute: 'taken'
    })
  })

  it('tecla sozinha vai para o hook (não registra no sistema) e dispara uma vez por toque', async () => {
    const { sender } = await setup()
    expect(await setGlobal(sender, [{ id: 'toggleMute', binding: 'Delete' }])).toEqual({
      toggleMute: 'ok'
    })
    expect(h.shortcuts.size).toBe(0)
    expect(h.hook.running).toBe(true)
    emit('keydown', keyEvent(VC_DELETE))
    emit('keydown', keyEvent(VC_DELETE)) // auto-repetição
    emit('keyup', keyEvent(VC_DELETE))
    emit('keydown', keyEvent(VC_DELETE, { ctrlKey: true })) // Ctrl+Delete não é Delete
    expect(fired()).toEqual(['toggleMute'])
  })

  it('hook que não liga (ex.: sem permissão): unsupported', async () => {
    const { sender } = await setup()
    h.hook.startFails = true
    expect(await setGlobal(sender, [{ id: 'toggleMute', binding: 'Delete' }])).toEqual({
      toggleMute: 'unsupported'
    })
  })

  it('hook que falhou e depois liga não acumula ouvintes (dispara uma vez só)', async () => {
    const { sender } = await setup()
    h.hook.startFails = true
    await setGlobal(sender, [{ id: 'toggleDeafen', binding: 'Mouse3' }])
    await setGlobal(sender, [{ id: 'toggleDeafen', binding: 'Mouse3' }])
    h.hook.startFails = false
    expect(await setGlobal(sender, [{ id: 'toggleDeafen', binding: 'Mouse3' }])).toEqual({
      toggleDeafen: 'ok'
    })
    emit('mousedown', { button: 4 })
    expect(fired()).toEqual(['toggleDeafen'])
  })

  it('pedidos seguidos são aplicados em ordem: vale o último', async () => {
    const { sender } = await setup()
    const first = setGlobal(sender, [{ id: 'toggleMute', binding: 'Delete' }])
    const second = setGlobal(sender, [{ id: 'toggleMute', binding: 'Ctrl+Shift+M' }])
    await Promise.all([first, second])
    expect(h.hook.running).toBe(false)
    expect([...h.shortcuts.keys()]).toEqual(['CommandOrControl+Shift+M'])
    expect(h.hook.listeners.keydown ?? []).toHaveLength(0)
  })

  it('o hook desliga quando não sobra nada para ele', async () => {
    const { sender } = await setup()
    await setGlobal(sender, [{ id: 'toggleMute', binding: 'Delete' }])
    expect(h.hook.running).toBe(true)
    await setGlobal(sender, [{ id: 'toggleMute', binding: 'Ctrl+Shift+M' }])
    expect(h.hook.running).toBe(false)
    expect(h.hook.listeners.keydown ?? []).toHaveLength(0)
  })

  it('botão do mouse continua pelo hook', async () => {
    const { sender } = await setup()
    expect(await setGlobal(sender, [{ id: 'toggleDeafen', binding: 'Mouse3' }])).toEqual({
      toggleDeafen: 'ok'
    })
    emit('mousedown', { button: 4 }) // hook: 4 = lateral 1 = MouseEvent.button 3
    expect(fired()).toEqual(['toggleDeafen'])
  })

  it('suspenso (gravando um atalho): solta tudo; ao voltar, reaplica e avisa o status', async () => {
    const { sender } = await setup()
    await setGlobal(sender, [
      { id: 'toggleMute', binding: 'Delete' },
      { id: 'toggleDeafen', binding: 'Ctrl+Shift+D' }
    ])
    h.handlers['keybinds:suspend']({ sender }, true)
    await vi.waitFor(() => expect(h.hook.running).toBe(false))
    expect(h.shortcuts.size).toBe(0)
    emit('keydown', keyEvent(VC_DELETE))
    expect(fired()).toEqual([])

    h.handlers['keybinds:suspend']({ sender }, false)
    await vi.waitFor(() =>
      expect(h.sent).toContainEqual(['keybinds:status', { toggleMute: 'ok', toggleDeafen: 'ok' }])
    )
    expect(h.hook.running).toBe(true)
  })

  it('ignora lista de outra janela, ação que não pode ser global e atalho inválido', async () => {
    const { sender } = await setup()
    expect(await setGlobal({}, [{ id: 'toggleMute', binding: 'Delete' }])).toEqual({})
    expect(
      await setGlobal(sender, [
        { id: 'quickSwitcher', binding: 'Delete' },
        { id: 'toggleMute', binding: 'Escape' }
      ])
    ).toEqual({})
  })

  it('ao sair, solta o sistema e para o hook', async () => {
    const { sender } = await setup()
    await setGlobal(sender, [
      { id: 'toggleMute', binding: 'Delete' },
      { id: 'toggleDeafen', binding: 'Ctrl+Shift+D' }
    ])
    h.appHandlers['before-quit']()
    expect(h.shortcuts.size).toBe(0)
    expect(h.hook.running).toBe(false)
  })
})
