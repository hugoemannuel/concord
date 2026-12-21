import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  dir: '',
  handlers: {} as Record<string, (...a: unknown[]) => unknown>
}))
vi.mock('electron', () => ({
  app: { getPath: () => h.dir, getAppPath: () => '/app' },
  ipcMain: { handle: (ch: string, fn: (...a: unknown[]) => unknown) => (h.handlers[ch] = fn) }
}))

const DEFAULTS = { window: '/app/resources/icon.png', small: '/tray.png', large: '/tray-2x.png' }
const NEON = {
  window: join('/app/resources/app-icons/neon/icon.png'),
  small: join('/app/resources/app-icons/neon/tray.png'),
  large: join('/app/resources/app-icons/neon/tray-2x.png')
}
const realPlatform = process.platform
const platform = (value: string): void => void Object.defineProperty(process, 'platform', { value })
const prefFile = (): string => join(h.dir, 'app-icon.json')

type Win = import('electron').BrowserWindow
function fakeWindow(): { win: Win; setIcon: ReturnType<typeof vi.fn>; show: () => void; webContents: object } {
  const setIcon = vi.fn()
  let onShow = (): void => {}
  const webContents = {}
  const win = { webContents, setIcon, isDestroyed: () => false, on: (_: string, fn: () => void) => (onShow = fn) }
  return { win: win as unknown as Win, setIcon, show: () => onShow(), webContents }
}

async function open(): Promise<typeof import('./appIcon')> {
  vi.resetModules()
  const mod = await import('./appIcon')
  mod.loadAppIcon(DEFAULTS)
  return mod
}

describe('ícone do app no desktop', () => {
  beforeEach(() => {
    h.dir = mkdtempSync(join(tmpdir(), 'app-icon-'))
    h.handlers = {}
    platform('linux')
  })
  afterEach(() => {
    rmSync(h.dir, { recursive: true, force: true })
    platform(realPlatform)
  })

  it('sem escolha, ou com arquivo estragado ou id desconhecido, é o ícone de sempre', async () => {
    expect((await open()).appIconFiles()).toEqual(DEFAULTS)
    for (const content of ['{', 'null', '{"id":"../../x"}', '{"id":"antigo"}']) {
      writeFileSync(prefFile(), content)
      expect((await open()).appIconFiles()).toEqual(DEFAULTS)
    }
  })

  it('a escolha vale na hora, avisa a bandeja e vale ao reabrir, já na primeira janela', async () => {
    const mod = await open()
    const { win, setIcon, webContents } = fakeWindow()
    const changed = vi.fn()
    mod.registerAppIcon(() => win, changed)
    expect(h.handlers['app-icon:get']()).toBe('padrao')
    expect(h.handlers['app-icon:set']({ sender: webContents }, 'neon')).toBe('neon')
    expect(setIcon).toHaveBeenCalledWith(NEON.window)
    expect(changed).toHaveBeenCalledTimes(1)
    expect(JSON.parse(readFileSync(prefFile(), 'utf8'))).toEqual({ id: 'neon' })

    const again = await open()
    expect(again.appIconFiles()).toEqual(NEON)
    expect(again.windowIconOptions()).toEqual({ icon: NEON.window })
  })

  it('outra página ou id fora do catálogo não troca nada', async () => {
    const mod = await open()
    const { win, setIcon, webContents } = fakeWindow()
    mod.registerAppIcon(() => win, vi.fn())
    expect(h.handlers['app-icon:set']({ sender: {} }, 'neon')).toBeNull()
    expect(h.handlers['app-icon:set']({ sender: webContents }, '../neon')).toBeNull()
    expect(setIcon).not.toHaveBeenCalled()
    expect(mod.appIconFiles()).toEqual(DEFAULTS)
  })

  it('no Linux o ícone é reenviado toda vez que a janela aparece (Wayland)', async () => {
    writeFileSync(prefFile(), '{"id":"neon"}')
    const mod = await open()
    const { win, setIcon, show } = fakeWindow()
    mod.keepWindowIcon(win)
    show()
    show()
    expect(setIcon.mock.calls).toEqual([[NEON.window], [NEON.window]])
  })

  it('no Windows o padrão é o ícone do .exe; só a variação é passada à janela', async () => {
    platform('win32')
    const mod = await open()
    expect(mod.windowIconOptions()).toEqual({})
    const { win, setIcon, show } = fakeWindow()
    mod.keepWindowIcon(win)
    show()
    expect(setIcon).not.toHaveBeenCalled()
    writeFileSync(prefFile(), '{"id":"neon"}')
    expect((await open()).windowIconOptions()).toEqual({ icon: NEON.window })
  })

  it('no macOS a janela não tem ícone próprio', async () => {
    platform('darwin')
    writeFileSync(prefFile(), '{"id":"neon"}')
    const mod = await open()
    expect(mod.windowIconOptions()).toEqual({})
  })
})
