import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  onOpenUrl: null as null | ((event: { preventDefault(): void }, url: string) => void)
}))

vi.mock('electron', () => ({
  app: {
    isPackaged: true,
    setAsDefaultProtocolClient: vi.fn(),
    on: (_: string, fn: typeof h.onOpenUrl) => (h.onOpenUrl = fn)
  },
  ipcMain: {
    handle: (channel: string, fn: (...args: unknown[]) => unknown) => h.handlers.set(channel, fn)
  },
  shell: { openExternal: vi.fn() }
}))
vi.stubGlobal('__CONCORD_UPDATE_URL__', 'https://app.exemplo.com/updates')

import { handleInviteArgs, handleInviteUrl, setupInviteProtocol } from './inviteProtocol'

const webContents = { send: vi.fn() }
const getWindow = (): never => ({ isDestroyed: () => false, webContents }) as never
const invite = (): unknown => h.handlers.get('invite:take-pending')?.()
const authorize = (): unknown => h.handlers.get('authorize:take-pending')?.({ sender: webContents })

const INVITE = 'salinha://convite/K7P2QX9M'
const AUTHORIZE = 'salinha://autorizar?client_id=abc'

beforeEach(() => {
  setupInviteProtocol(getWindow)
  invite()
  authorize()
  webContents.send.mockClear()
})

describe('links salinha://', () => {
  it.each([
    ['segunda instância', (url: string) => handleInviteArgs(['Salinha.exe', url], getWindow)],
    ['open-url do macOS', (url: string) => h.onOpenUrl?.({ preventDefault: vi.fn() }, url)]
  ])('%s: convite e pedido de programa vão cada um para o seu lugar', (_, open) => {
    open(INVITE)
    expect(webContents.send).toHaveBeenLastCalledWith('invite:open')
    expect(authorize()).toBeNull()
    expect(invite()).toBe('K7P2QX9M')

    open(AUTHORIZE)
    expect(webContents.send).toHaveBeenLastCalledWith('authorize:open')
    expect(invite()).toBeNull()
    expect(authorize()).toBe('/autorizar?client_id=abc')
  })

  it('qualquer outro salinha:// é ignorado', () => {
    handleInviteArgs(['Salinha.exe', 'salinha://servers/1'], getWindow)
    expect(webContents.send).not.toHaveBeenCalled()
  })

  it('convite https nosso abre no app; o resto segue para o navegador', () => {
    expect(handleInviteUrl('https://app.exemplo.com/convite/K7P2QX9M', getWindow)).toBe(true)
    expect(invite()).toBe('K7P2QX9M')
    expect(handleInviteUrl('https://outro.com/convite/K7P2QX9M', getWindow)).toBe(false)
  })
})
