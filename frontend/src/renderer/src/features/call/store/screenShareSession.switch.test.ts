import { beforeEach, describe, expect, it, vi } from 'vitest'

// Trocar a tela ou janela com a live no ar, pelo Chromium: quem assiste não perde a live.

const rtc = vi.hoisted(() => ({
  askScreenQuality: vi.fn(async (): Promise<unknown> => null),
  getDisplayStream: vi.fn(),
  getOtherDisplayStream: vi.fn()
}))
vi.mock('../lib/rtc', () => rtc)
const native = vi.hoisted(() => ({
  tryNativeLive: vi.fn(),
  followNativeLive: vi.fn(),
  nativeLiveActive: vi.fn(() => false),
  setNativeLiveQuality: vi.fn((): unknown => null),
  stopNativeLive: vi.fn()
}))
vi.mock('../lib/nativeLiveShare', () => native)
const nativeSwitch = vi.hoisted(() => ({ switchNativeSource: vi.fn(async () => true) }))
vi.mock('../lib/nativeLiveSwitch', () => nativeSwitch)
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
const cleanup = vi.hoisted(() => ({ notifyScreenShareEnded: vi.fn() }))
vi.mock('../lib/screenCleanup', async (original) => ({ ...(await original<object>()), ...cleanup }))
vi.mock('../../../shared/api/client', () => ({ ApiError: class extends Error {} }))
vi.mock('../../../shared/store/toastStore', () => ({
  showToast: { error: vi.fn(), info: vi.fn() }
}))

import { showToast } from '../../../shared/store/toastStore'
import { useGameBroadcastStore } from '../../activity/store/gameBroadcastStore'
import { rememberStreamQuality } from '../lib/screenShareQuality'
import { switchScreenSource } from '../lib/screenSourceSwitch'
import { closeWindow, fakeStream, setup } from './screenShareSession.fakes'

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))
const cancelled = (): DOMException => new DOMException('', 'NotAllowedError')

interface FakeSound {
  track: { kind: string; stop: ReturnType<typeof vi.fn> }
  detach: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}
const windowSound = (): FakeSound => ({
  track: { kind: 'audio', stop: vi.fn() },
  detach: vi.fn(),
  stop: vi.fn()
})
const videoOf = (stream: MediaStream): { stop: ReturnType<typeof vi.fn> } =>
  stream.getVideoTracks()[0] as unknown as { stop: ReturnType<typeof vi.fn> }

/** A live de uma janela no ar pelo Chromium, com o som dela. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
async function onAir() {
  const old = fakeStream()
  const sound = windowSound()
  rtc.getDisplayStream.mockResolvedValueOnce(old)
  audio.takeWindowAudio.mockResolvedValueOnce(sound)
  const call = setup()
  await call.share.start()
  vi.clearAllMocks()
  return { ...call, old, sound }
}

/** O seletor aberto até a pessoa responder. */
function openPicker(): { choose: (stream: MediaStream) => void; fail: (err: unknown) => void } {
  const answer: { choose?: (stream: MediaStream) => void; fail?: (err: unknown) => void } = {}
  rtc.getOtherDisplayStream.mockReturnValueOnce(
    new Promise((resolve, reject) => Object.assign(answer, { choose: resolve, fail: reject }))
  )
  return { choose: (stream) => answer.choose?.(stream), fail: (err) => answer.fail?.(err) }
}

beforeEach(() => {
  vi.clearAllMocks()
  native.tryNativeLive.mockResolvedValue({ status: 'fallback' })
})

describe('trocar a janela pelo Chromium', () => {
  it('a nova entra na sala antes de a antiga sair, sem anunciar fim nenhum', async () => {
    const { media, announce, get, old, sound } = await onAir()
    const picker = openPicker()
    const switching = switchScreenSource()
    await flush()
    // Com o seletor aberto a antiga segue no ar.
    expect(get().localScreenStream).toBe(old)
    expect(media.unpublish).not.toHaveBeenCalled()

    const next = fakeStream()
    const quality = { resolution: '720p', frameRate: 60 } as const
    rememberStreamQuality(next, quality)
    const nextSound = windowSound()
    audio.takeWindowAudio.mockResolvedValueOnce(nextSound)
    picker.choose(next)
    await switching

    expect(media.publishScreen).toHaveBeenCalledExactlyOnceWith(next)
    expect(media.unpublish).toHaveBeenCalledExactlyOnceWith(old)
    // Regressão (ADR 0139): na ordem contrária quem assistia perdia a live.
    expect(media.publishScreen.mock.invocationCallOrder[0]).toBeLessThan(
      media.unpublish.mock.invocationCallOrder[0]
    )
    expect(videoOf(old).stop).toHaveBeenCalled()
    expect(get()).toMatchObject({ isScreenSharing: true, screenShareQuality: quality })
    expect(get().localScreenStream).toBe(next)
    expect(announce).not.toHaveBeenCalled()
    expect(cleanup.notifyScreenShareEnded).not.toHaveBeenCalled()
    // O main já captura o som da janela nova: parar o antigo por lá mataria este.
    expect(sound.detach).toHaveBeenCalledTimes(1)
    expect(sound.stop).not.toHaveBeenCalled()
    expect(nextSound.stop).not.toHaveBeenCalled()
    expect(next.getAudioTracks()).toEqual([nextSound.track])
  })

  // Regressão: cancelar matava o som da janela que seguia no ar.
  it('fechou o seletor: a imagem E o som da live seguem, sem aviso', async () => {
    const { media, announce, get, old, sound } = await onAir()
    rtc.getOtherDisplayStream.mockRejectedValueOnce(cancelled())
    await switchScreenSource()
    expect(get()).toMatchObject({ isScreenSharing: true })
    expect(get().localScreenStream).toBe(old)
    expect(videoOf(old).stop).not.toHaveBeenCalled()
    expect(sound.track.stop).not.toHaveBeenCalled()
    expect(sound.stop).not.toHaveBeenCalled()
    expect(sound.detach).not.toHaveBeenCalled()
    expect(audio.abortWindowAudio).not.toHaveBeenCalled()
    expect(cleanup.notifyScreenShareEnded).not.toHaveBeenCalled()
    expect(media.unpublish).not.toHaveBeenCalled()
    expect(announce).not.toHaveBeenCalled()
    expect(showToast.error).not.toHaveBeenCalled()
  })

  it('a janela escolhida falhou: avisa, e a live segue com a anterior', async () => {
    const { get, old, sound } = await onAir()
    rtc.getOtherDisplayStream.mockRejectedValueOnce(new DOMException('', 'NotReadableError'))
    await switchScreenSource()
    expect(showToast.error).toHaveBeenCalledTimes(1)
    expect(get().localScreenStream).toBe(old)
    expect(sound.stop).not.toHaveBeenCalled()
    expect(audio.abortWindowAudio).not.toHaveBeenCalled()
  })

  it.each(['parei', 'a janela antiga fechou'])(
    '%s com o seletor aberto: a captura nova é solta sem ir ao ar',
    async (how) => {
      const { share, media, announce, get, old } = await onAir()
      const picker = openPicker()
      const switching = switchScreenSource()
      if (how === 'parei') share.stop()
      else closeWindow(old)
      announce.mockClear()
      const late = fakeStream()
      const lateSound = windowSound()
      audio.takeWindowAudio.mockResolvedValueOnce(lateSound)
      picker.choose(late)
      await switching
      expect(media.publishScreen).not.toHaveBeenCalled()
      expect(videoOf(late).stop).toHaveBeenCalled()
      expect(lateSound.stop).toHaveBeenCalledTimes(1)
      expect(get()).toMatchObject({ isScreenSharing: false, localScreenStream: null })
      expect(announce).not.toHaveBeenCalled()
    }
  )

  it('a live acabou e o seletor falhou depois: nada a avisar', async () => {
    const { share } = await onAir()
    const picker = openPicker()
    const switching = switchScreenSource()
    share.stop()
    picker.fail(new Error('sem captura'))
    await switching
    expect(showToast.error).not.toHaveBeenCalled()
  })

  it('dois cliques abrem um seletor só; terminada a troca, dá para trocar de novo', async () => {
    await onAir()
    const picker = openPicker()
    const switching = switchScreenSource()
    await switchScreenSource()
    expect(rtc.getOtherDisplayStream).toHaveBeenCalledTimes(1)
    picker.choose(fakeStream())
    await switching
    rtc.getOtherDisplayStream.mockRejectedValueOnce(cancelled())
    await switchScreenSource()
    expect(rtc.getOtherDisplayStream).toHaveBeenCalledTimes(2)
  })

  it('parei enquanto a nova entrava na sala: as duas saem na hora', async () => {
    const { share, media, get, old } = await onAir()
    const next = fakeStream()
    rtc.getOtherDisplayStream.mockResolvedValueOnce(next)
    let settle = (): void => {}
    media.publishScreen.mockReturnValueOnce(new Promise<void>((resolve) => (settle = resolve)))
    const switching = switchScreenSource()
    await flush()
    share.stop()
    await flush()
    const gone = (media.unpublish.mock.calls as unknown[][]).map(([stream]) => stream)
    expect(gone).toEqual([next, old])
    expect(videoOf(old).stop).toHaveBeenCalled()
    expect(videoOf(next).stop).toHaveBeenCalled()
    settle()
    await switching
    expect(get().isScreenSharing).toBe(false)
  })

  it('a janela antiga fecha depois da troca: a live segue; a nova fecha: ela acaba', async () => {
    const { get, old } = await onAir()
    const next = fakeStream()
    rtc.getOtherDisplayStream.mockResolvedValueOnce(next)
    await switchScreenSource()
    closeWindow(old)
    expect(get().isScreenSharing).toBe(true)
    closeWindow(next)
    expect(get().isScreenSharing).toBe(false)
  })

  it('trocar de qualidade enquanto a nova entra não mexe em nada', async () => {
    const { share, media } = await onAir()
    rtc.getOtherDisplayStream.mockResolvedValueOnce(fakeStream())
    let settle = (): void => {}
    media.publishScreen.mockReturnValueOnce(new Promise<void>((resolve) => (settle = resolve)))
    const switching = switchScreenSource()
    await flush()
    share.updateQuality({ resolution: '720p', frameRate: 60 })
    expect(media.updateScreenQuality).not.toHaveBeenCalled()
    settle()
    await switching
    share.updateQuality({ resolution: '720p', frameRate: 60 })
    expect(media.updateScreenQuality).toHaveBeenCalledTimes(1)
  })

  it('sem conexão com a sala: a captura troca, e a próxima conexão publica a nova', async () => {
    const { share, media, lose, get } = await onAir()
    const next = fakeStream()
    rtc.getOtherDisplayStream.mockResolvedValueOnce(next)
    lose()
    await switchScreenSource()
    expect(media.publishScreen).not.toHaveBeenCalled()
    expect(get().localScreenStream).toBe(next)
    await share.publishPending(media as never, 'c1')
    expect(media.publishScreen).toHaveBeenCalledExactlyOnceWith(next)
  })
})

describe('quando a troca vale', () => {
  it('sem live, ou sem poder transmitir: não abre seletor nenhum', async () => {
    setup()
    await switchScreenSource()
    expect(showToast.error).not.toHaveBeenCalled()
    setup({ isScreenSharing: true, canStream: false })
    await switchScreenSource()
    expect(rtc.getOtherDisplayStream).not.toHaveBeenCalled()
    expect(nativeSwitch.switchNativeSource).not.toHaveBeenCalled()
  })

  it('live nativa: quem troca é o motor, sem captura do Chromium', async () => {
    setup({ isScreenSharing: true })
    await switchScreenSource()
    expect(nativeSwitch.switchNativeSource).toHaveBeenCalledTimes(1)
    expect(rtc.getOtherDisplayStream).not.toHaveBeenCalled()
  })

  // O cartão do jogo dizia que ainda transmitia o jogo depois da troca.
  it('o jogo do cartão deixa de ser o que está no ar; cancelada, continua sendo', async () => {
    setup({ isScreenSharing: true })
    useGameBroadcastStore.getState().set('Hades')
    nativeSwitch.switchNativeSource.mockResolvedValueOnce(false)
    await switchScreenSource()
    expect(useGameBroadcastStore.getState().game).toBe('Hades')
    await switchScreenSource()
    expect(useGameBroadcastStore.getState().game).toBeNull()
  })
})
