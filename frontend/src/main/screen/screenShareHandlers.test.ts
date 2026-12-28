import { beforeEach, describe, expect, it, vi } from 'vitest'

type Handler = (event: unknown, ...args: unknown[]) => unknown
type Display = (request: { audioRequested: boolean }, callback: (streams: unknown) => void) => void

const electron = vi.hoisted(() => ({
  handlers: new Map<string, unknown>(),
  display: null as unknown,
  getSources: vi.fn(async (): Promise<{ id: string }[]> => [])
}))
vi.mock('electron', () => {
  const register = (channel: string, handler: unknown): unknown =>
    electron.handlers.set(channel, handler)
  return {
    app: { on: vi.fn() },
    desktopCapturer: { getSources: electron.getSources },
    ipcMain: { handle: register, on: register },
    session: {
      defaultSession: {
        setDisplayMediaRequestHandler: (handler: unknown) => (electron.display = handler)
      }
    }
  }
})
const game = vi.hoisted(() => ({ findGameWindow: vi.fn(async (): Promise<string | null> => null) }))
vi.mock('./gameWindow', async (original) => ({
  ...(await original<typeof import('./gameWindow')>()),
  findGameWindow: game.findGameWindow
}))
const audio = vi.hoisted(() => ({ stopWindowAudio: vi.fn(), logAudio: vi.fn() }))
vi.mock('./screenAudio', () => ({ ...audio, audioLogPath: () => '', startWindowAudio: vi.fn() }))
const share = vi.hoisted(() => ({ shareStreams: vi.fn(async (id: string) => ({ video: { id } })) }))
vi.mock('./shareSource', () => share)
vi.mock('./minimizedWindows', () => ({ restoreWindow: vi.fn() }))
vi.mock('./pickerList', () => ({ listPickerSources: async () => ['fontes'] }))
const portal = vi.hoisted(() => ({ checkScreenCastPortal: vi.fn(async () => 'missing') }))
vi.mock('./screenPortal', () => portal)
vi.mock('./windowWatch', () => ({
  bindWindowWatchExit: vi.fn(),
  WindowWatch: class {
    watch = vi.fn()
    stop = vi.fn()
  }
}))

import { registerScreenShareHandlers } from './screenShareHandlers'
import type { ShareDeps } from './shareSource'

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function setup(flow: 'app' | 'portal' = 'app') {
  const send = vi.fn()
  const webContents = { send }
  const picker = registerScreenShareHandlers(() => ({ webContents }) as never, flow)
  const call = (channel: string, ...args: unknown[]): unknown =>
    (electron.handlers.get(channel) as Handler)({ sender: webContents }, ...args)
  /** O mesmo canal, chamado por outra página (overlay, atividade). */
  const intrude = (channel: string, ...args: unknown[]): unknown =>
    (electron.handlers.get(channel) as Handler)({ sender: {} }, ...args)
  const getDisplayMedia = (): ReturnType<typeof vi.fn> => {
    const callback = vi.fn()
    ;(electron.display as Display)({ audioRequested: true }, callback)
    return callback
  }
  return { picker, send, call, intrude, getDisplayMedia }
}

beforeEach(() => {
  vi.clearAllMocks()
  electron.handlers.clear()
})

describe('entregar a fonte escolhida ao Chromium', () => {
  // Regressão: cada janela que recusa a captura segurava a lista por ~1,1 s, e a
  // live levava segundos para começar (ou para voltar quando o motor nativo cai).
  it('procura a fonte pelo id sem gerar miniaturas', async () => {
    const { picker, getDisplayMedia } = setup()
    picker.prefer('window:42:0')
    getDisplayMedia()
    await flush()
    const [, deps] = share.shareStreams.mock.calls[0] as unknown as [string, ShareDeps]
    await deps.listSources()
    expect(electron.getSources).toHaveBeenCalledWith({
      types: ['screen', 'window'],
      thumbnailSize: { width: 0, height: 0 }
    })
  })
})

describe('seletor para a live nativa (sem getDisplayMedia)', () => {
  it('abre o modal e devolve a escolha; o Chromium não entra', async () => {
    const { picker, send, call } = setup()
    const choice = picker.pick()
    expect(send).toHaveBeenCalledWith('screen-picker:show')
    expect(await call('screen-picker:sources')).toEqual(['fontes'])
    call('screen-picker:select', 'window:42:0')
    expect(await choice).toBe('window:42:0')
    expect(share.shareStreams).not.toHaveBeenCalled()
  })

  it('cancelou, a janela fechou ou outro pedido chegou: null', async () => {
    const { picker, call, getDisplayMedia } = setup()
    const cancelled = picker.pick()
    call('screen-picker:cancel')
    expect(await cancelled).toBeNull()
    const closed = picker.pick()
    picker.dismiss()
    expect(await closed).toBeNull()
    const replaced = picker.pick()
    getDisplayMedia()
    expect(await replaced).toBeNull()
  })

  it('card do jogo: a janela dele, sem abrir o modal, uma vez só', async () => {
    const { picker, send, call } = setup()
    game.findGameWindow.mockResolvedValueOnce('window:7:0')
    expect(await call('screen-share:prefer-game', 'Jogo')).toBe('window:7:0')
    expect(await picker.pick()).toBe('window:7:0')
    expect(send).not.toHaveBeenCalled()
    void picker.pick()
    expect(send).toHaveBeenCalledWith('screen-picker:show')
  })

  it('sem pedido, ou por outra página, não lista nem escolhe', async () => {
    const { picker, call, intrude } = setup()
    expect(await call('screen-picker:sources')).toEqual([])
    const choice = picker.pick()
    expect(await intrude('screen-picker:sources')).toEqual([])
    intrude('screen-picker:select', 'window:1:0')
    intrude('screen-picker:cancel')
    call('screen-picker:select', 'arquivo:///c:/')
    expect(await intrude('screen-share:prefer-game', 'Jogo')).toBeNull()
    expect(game.findGameWindow).not.toHaveBeenCalled()
    call('screen-picker:select', 'screen:0:0')
    expect(await choice).toBe('screen:0:0')
  })

  it('avisos da live chegam à página pelos canais que ela já ouve', () => {
    const { picker, send } = setup()
    picker.warnWindowHidden()
    picker.warnNoWindowSound('native-live.log')
    expect(send.mock.calls).toEqual([
      ['screen-share:window-hidden'],
      ['screen-audio:fallback', 'native-live.log']
    ])
  })
})

describe('getDisplayMedia (Chromium)', () => {
  it('pede a fonte no modal e responde com ela', async () => {
    const { send, call, getDisplayMedia } = setup()
    const callback = getDisplayMedia()
    expect(send).toHaveBeenCalledWith('screen-picker:show')
    call('screen-picker:select', 'screen:1:0')
    await flush()
    expect(callback).toHaveBeenCalledExactlyOnceWith({ video: { id: 'screen:1:0' } })
  })

  it('o motor nativo falhou: a mesma fonte, sem abrir o modal de novo', async () => {
    const { picker, send, getDisplayMedia } = setup()
    picker.prefer('window:42:0')
    const callback = getDisplayMedia()
    await flush()
    expect(callback).toHaveBeenCalledExactlyOnceWith({ video: { id: 'window:42:0' } })
    expect(send).not.toHaveBeenCalled()
  })

  it('a live acabou sem o Chromium assumir: a fonte entregue não vale mais', async () => {
    const { picker, send, call } = setup()
    picker.prefer('window:42:0')
    call('screen-share:ended')
    void picker.pick()
    expect(send).toHaveBeenCalledExactlyOnceWith('screen-picker:show')
  })

  // Regressão: com uma live no ar, desistir de trocar a janela calava o som dela. Quem não tem
  // live no ar para o som que sobrou pelo renderer (abortWindowAudio, no screenShareSession).
  it('cancelar recusa o pedido e não mexe no som da live que está no ar', async () => {
    const { picker, call, getDisplayMedia } = setup()
    const callback = getDisplayMedia()
    call('screen-picker:cancel')
    expect(callback).toHaveBeenCalledExactlyOnceWith(null)
    const choice = picker.pick()
    call('screen-picker:cancel')
    expect(await choice).toBeNull()
    expect(audio.stopWindowAudio).not.toHaveBeenCalled()
  })
})

describe('seletor do sistema (Wayland)', () => {
  it('usa a fonte que o portal devolveu; cancelado ou com erro, recusa', async () => {
    const { send, getDisplayMedia } = setup('portal')
    electron.getSources.mockResolvedValueOnce([{ id: 'window:1:0' }])
    const chosen = getDisplayMedia()
    await flush()
    expect(chosen).toHaveBeenCalledExactlyOnceWith({ video: { id: 'window:1:0' } })
    const cancelled = getDisplayMedia()
    await flush()
    expect(cancelled).toHaveBeenCalledExactlyOnceWith(null)
    electron.getSources.mockRejectedValueOnce(new Error('portal'))
    const failed = getDisplayMedia()
    await flush()
    expect(failed).toHaveBeenCalledExactlyOnceWith(null)
    expect(send).not.toHaveBeenCalled()
  })

  it('só o pedido mais novo responde', async () => {
    const { getDisplayMedia } = setup('portal')
    let answer: (sources: { id: string }[]) => void = () => {}
    electron.getSources.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const old = getDisplayMedia()
    electron.getSources.mockResolvedValueOnce([{ id: 'window:2:0' }])
    const fresh = getDisplayMedia()
    await flush()
    answer([{ id: 'window:1:0' }])
    await flush()
    expect(fresh).toHaveBeenCalledExactlyOnceWith({ video: { id: 'window:2:0' } })
    expect(old).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('sem o portal: diz o que instalar', async () => {
    expect(await setup('portal').call('screen-share:portal-status')).toMatchObject({
      status: 'missing',
      message: expect.any(String)
    })
    expect(await setup('app').call('screen-share:portal-status')).toMatchObject({
      status: 'available'
    })
  })
})
