import { beforeEach, describe, expect, it, vi } from 'vitest'

const { handlers, openExternal } = vi.hoisted(() => ({
  handlers: new Map<string, (event: unknown, arg?: unknown) => unknown>(),
  openExternal: vi.fn()
}))

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (event: unknown, arg?: unknown) => unknown) =>
      handlers.set(channel, fn)
  },
  shell: { openExternal }
}))

import { offerAuthorizeArgs, offerAuthorizeUrl, setupAuthorizeLink } from './authorizeLink'

const webContents = { send: vi.fn() }
const win = { isDestroyed: () => false, webContents }
const getWindow = (): never => win as never
const event = { sender: webContents }
const LINK = 'salinha://autorizar?client_id=abc'

const take = (from: unknown = event): unknown => handlers.get('authorize:take-pending')?.(from)
const giveBack = (url: unknown, from: unknown = event): unknown =>
  handlers.get('authorize:return')?.(from, url)

beforeEach(() => {
  webContents.send.mockClear()
  openExternal.mockReset().mockResolvedValue(undefined)
  setupAuthorizeLink(getWindow)
  take()
})

describe('salinha://autorizar no processo principal', () => {
  it('guarda o pedido até a janela buscar, uma vez só, e avisa', () => {
    offerAuthorizeArgs(['Salinha.exe', LINK], getWindow)
    expect(webContents.send).toHaveBeenCalledWith('authorize:open')
    expect(take()).toBe('/autorizar?client_id=abc')
    expect(take()).toBeNull()
  })

  it('o link do macOS também vale; o mais novo vence', () => {
    offerAuthorizeUrl(LINK, getWindow)
    offerAuthorizeUrl('salinha://autorizar?client_id=def', getWindow)
    expect(take()).toBe('/autorizar?client_id=def')
  })

  it('sem janela ainda (partida a frio) só guarda', () => {
    offerAuthorizeUrl(LINK, () => null)
    expect(webContents.send).not.toHaveBeenCalled()
    expect(take()).toBe('/autorizar?client_id=abc')
  })

  it('ignora convite e outros links', () => {
    offerAuthorizeArgs(['Salinha.exe', 'salinha://convite/K7P2QX9M'], getWindow)
    offerAuthorizeUrl('salinha://outra?client_id=abc', getWindow)
    expect(webContents.send).not.toHaveBeenCalled()
    expect(take()).toBeNull()
  })

  it('só a janela principal busca o pedido', () => {
    offerAuthorizeUrl(LINK, getWindow)
    expect(take({ sender: {} })).toBeNull()
    expect(take()).toBe('/autorizar?client_id=abc')
  })
})

describe('volta para o programa', () => {
  it('abre fora do app o endereço de um programa', async () => {
    expect(await giveBack('cursor://anysphere.cursor-mcp/cb?code=x')).toBe(true)
    expect(openExternal).toHaveBeenCalledWith('cursor://anysphere.cursor-mcp/cb?code=x')
  })

  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'ms-settings:privacy', 'smb://x/y', 7])(
    'recusa %j',
    async (url) => {
      expect(await giveBack(url)).toBe(false)
      expect(openExternal).not.toHaveBeenCalled()
    }
  )

  it('outra janela (o overlay) não abre nada', async () => {
    expect(await giveBack('https://claude.ai/cb', { sender: {} })).toBe(false)
    expect(openExternal).not.toHaveBeenCalled()
  })

  it('o sistema não abriu: diz que não deu', async () => {
    openExternal.mockRejectedValue(new Error('sem programa'))
    expect(await giveBack('zed://x/y?code=1')).toBe(false)
  })
})
