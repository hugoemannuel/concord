import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CallMedia } from '../lib/livekit'

// A minha live pelo Chromium: capturar, publicar e soltar.

const rtc = vi.hoisted(() => ({
  askScreenQuality: vi.fn(async (): Promise<unknown> => null),
  getDisplayStream: vi.fn()
}))
vi.mock('../lib/rtc', () => rtc)
const native = vi.hoisted(() => ({
  tryNativeLive: vi.fn(),
  followNativeLive: vi.fn(),
  nativeLiveActive: vi.fn(() => false),
  stopNativeLive: vi.fn()
}))
vi.mock('../lib/nativeLiveShare', () => native)
vi.mock('../lib/screenSnapshot', () => ({}))
vi.mock('../lib/nativeLivePreview', () => ({}))
vi.mock('../api/calls', () => ({ putScreenPreview: vi.fn() }))
const audio = vi.hoisted(() => ({
  resetWindowAudio: vi.fn(),
  abortWindowAudio: vi.fn(),
  notePickedSource: vi.fn(),
  takeWindowAudio: vi.fn(async (): Promise<unknown> => null)
}))
vi.mock('../lib/windowAudio', () => audio)
vi.mock('../../../shared/api/client', () => ({ ApiError: class extends Error {} }))
vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { error: vi.fn(), info: vi.fn() }
}))

import { ScreenShareSetupError } from '../lib/displayMedia'
import { showToast } from '../../../shared/store/toastStore'
import { fakeStream, setup } from './screenShareSession.fakes'

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.clearAllMocks()
  native.tryNativeLive.mockResolvedValue({ status: 'fallback' })
})

describe('live pelo Chromium', () => {
  it('janela: o som do helper substitui o do sistema, e para junto com a live', async () => {
    const captured = { track: { kind: 'audio', stop: vi.fn() }, stop: vi.fn() }
    audio.takeWindowAudio.mockResolvedValueOnce(captured)
    const stream = fakeStream()
    rtc.getDisplayStream.mockResolvedValueOnce(stream)
    const { share } = setup()
    await share.start()
    expect(stream.getAudioTracks()).toEqual([captured.track])
    share.stop()
    expect(captured.stop).toHaveBeenCalledTimes(1)
  })

  it('a chamada acabou com o seletor aberto: larga a captura', async () => {
    const stream = fakeStream()
    const { share, change, media } = setup()
    rtc.getDisplayStream.mockImplementationOnce(async () => {
      change({ callId: null, status: 'idle' })
      return stream
    })
    await share.start()
    expect(stream.getVideoTracks()[0].stop).toHaveBeenCalled()
    expect(media.publishScreen).not.toHaveBeenCalled()
  })

  it('ligada antes da sala conectar: publica ao conectar; se falhar, para só a tela', async () => {
    rtc.getDisplayStream.mockResolvedValueOnce(fakeStream())
    const { share, media, get } = setup()
    await share.start()
    const connection = media as unknown as CallMedia
    await share.publishPending(connection, 'c1')
    expect(media.publishScreen).toHaveBeenCalledTimes(2)
    media.publishScreen.mockRejectedValueOnce(new Error('sala'))
    await share.publishPending(connection, 'c1')
    expect(showToast.error).toHaveBeenCalledTimes(1)
    expect(get().isScreenSharing).toBe(false)
  })

  // Regressão: a sala caía com o Chromium assumindo a live, e ela acabava de vez, com aviso.
  it('a sala caiu enquanto publicava: a live segue, e a próxima conexão a publica', async () => {
    const stream = fakeStream()
    rtc.getDisplayStream.mockResolvedValueOnce(stream)
    const { share, media, get, lose } = setup()
    media.publishScreen.mockImplementationOnce(async () => {
      lose()
      throw new Error('sala')
    })
    await share.start()
    expect(showToast.error).not.toHaveBeenCalled()
    expect(get().isScreenSharing).toBe(true)
    await share.publishPending(media as unknown as CallMedia, 'c1')
    expect(media.publishScreen).toHaveBeenLastCalledWith(stream)
    expect(media.unpublish).not.toHaveBeenCalled()
  })

  // Regressão: a tela já parada ficava publicada na sala até a pessoa sair da chamada.
  it.each(['tudo entrou', 'o som falhou depois do vídeo'])(
    'parei enquanto publicava (%s): ela sai da sala assim que chega',
    async (how) => {
      const stream = fakeStream()
      rtc.getDisplayStream.mockResolvedValueOnce(stream)
      const { share, media } = setup()
      let settle = (): void => {}
      const publishing = new Promise<void>((resolve, reject) => {
        settle = () => (how === 'tudo entrou' ? resolve() : reject(new Error('som')))
      })
      media.publishScreen.mockReturnValueOnce(publishing)
      const starting = share.start()
      await flush()
      share.stop()
      media.unpublish.mockClear()
      settle()
      await starting
      expect(media.unpublish).toHaveBeenCalledExactlyOnceWith(stream)
      expect(showToast.error).not.toHaveBeenCalled()
    }
  )

  it('explica por que não deu; quem só fechou o seletor não vê aviso', async () => {
    const { share } = setup()
    rtc.getDisplayStream.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
    await share.start()
    expect(showToast.error).not.toHaveBeenCalled()
    rtc.askScreenQuality.mockRejectedValueOnce(new ScreenShareSetupError('Instale o portal'))
    await share.start()
    expect(showToast.error).toHaveBeenLastCalledWith('Instale o portal', expect.any(Number))
    native.tryNativeLive.mockRejectedValueOnce(new Error('fonte não encontrada'))
    await share.start()
    expect(showToast.error).toHaveBeenLastCalledWith('Não foi possível compartilhar a tela.')
  })

  it('sem permissão para transmitir, ou já transmitindo: não abre nada', async () => {
    await setup({ canStream: false }).share.start()
    expect(showToast.error).toHaveBeenCalledTimes(1)
    await setup({ isScreenSharing: true }).share.start()
    expect(native.tryNativeLive).not.toHaveBeenCalled()
  })
})
