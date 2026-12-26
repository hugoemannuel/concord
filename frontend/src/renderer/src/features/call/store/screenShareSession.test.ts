import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CallMedia } from '../lib/livekit'
import type { NativeShareRequest, NativeShareResult } from '../lib/nativeLiveShare'

// A live da chamada (motor nativo e Chromium) com um estado de chamada falso; o
// caminho inteiro pelo Chromium, com a sala, fica nos testes do callStore.

const rtc = vi.hoisted(() => ({
  askScreenQuality: vi.fn(async (): Promise<unknown> => null),
  getDisplayStream: vi.fn()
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
const snapshot = vi.hoisted(() => ({
  captureScreenPreview: vi.fn(async () => 'CHROMIUM'),
  nativePreviewSnapshot: vi.fn((): Promise<string> | undefined => undefined)
}))
vi.mock('../lib/screenSnapshot', () => snapshot)
vi.mock('../lib/nativeLivePreview', () => snapshot)
const api = vi.hoisted(() => ({ putScreenPreview: vi.fn(async () => {}) }))
vi.mock('../api/calls', () => api)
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

import { ScreenShareSetupError } from '../lib/displayMedia'
import { showToast } from '../../../shared/store/toastStore'
import type { CallState } from './callStore'
import { createScreenShare } from './screenShareSession'

const QUALITY = { resolution: 'source', frameRate: 60 } as const
/** O motor caiu: o Chromium segue com a mesma fonte e a mesma qualidade. */
const CHROMIUM = { next: 'chromium', sourceId: 'window:42:0', quality: QUALITY } as const

function fakeStream(): MediaStream {
  const track = { kind: 'video', stop: vi.fn(), addEventListener: vi.fn() }
  const sound = { kind: 'audio', stop: vi.fn() }
  const tracks: object[] = [track, sound]
  return {
    getTracks: () => tracks,
    getVideoTracks: () => [track],
    getAudioTracks: () => tracks.filter((t) => t !== track),
    addTrack: (added: object) => tracks.push(added),
    removeTrack: (gone: object) => tracks.splice(tracks.indexOf(gone), 1)
  } as unknown as MediaStream
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function setup(over: Partial<CallState> = {}) {
  let state = {
    status: 'active',
    callId: 'c1',
    canStream: true,
    isScreenSharing: false,
    screenSharers: ['bia'],
    screenShareQuality: null,
    pendingScreenQuality: null,
    localScreenStream: null,
    focusedScreenUserId: null,
    ...over
  } as CallState
  const media = {
    publishScreen: vi.fn(async () => {}),
    updateScreenQuality: vi.fn(async () => {}),
    unpublish: vi.fn(async () => {})
  }
  const announce = vi.fn()
  let connected = true
  const share = createScreenShare({
    get: () => state,
    set: (update) =>
      (state = { ...state, ...(typeof update === 'function' ? update(state) : update) }),
    media: () => (connected ? (media as unknown as CallMedia) : null),
    busy: () => false,
    meId: () => 'eu',
    announce
  })
  return {
    share,
    media,
    announce,
    get: () => state,
    lose: () => (connected = false),
    change: (next: Partial<CallState>) => (state = { ...state, ...next })
  }
}

const onAir = (stream: MediaStream | null): NativeShareResult => ({
  status: 'started',
  quality: QUALITY,
  stream
})
const request = (): NativeShareRequest => native.tryNativeLive.mock.calls[0][0]
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.clearAllMocks()
  native.tryNativeLive.mockResolvedValue({ status: 'fallback' })
})

describe('live pelo motor nativo', () => {
  it('no ar: a minha tela é a prévia dele, sem getDisplayMedia', async () => {
    const { share, media, announce, get } = setup()
    const preview = fakeStream()
    native.tryNativeLive.mockResolvedValueOnce(onAir(preview))
    await share.start()
    expect(rtc.getDisplayStream).not.toHaveBeenCalled()
    expect(media.publishScreen).not.toHaveBeenCalled()
    expect(get()).toMatchObject({
      isScreenSharing: true,
      screenShareQuality: QUALITY,
      screenSharers: ['bia', 'eu'],
      focusedScreenUserId: 'eu'
    })
    expect(get().localScreenStream).toBe(preview)
    expect(announce).toHaveBeenCalledWith('c1', true)
  })

  it('Linux: a qualidade perguntada vai junto', async () => {
    rtc.askScreenQuality.mockResolvedValueOnce(QUALITY)
    native.tryNativeLive.mockResolvedValueOnce(onAir(null))
    const { share, get } = setup()
    await share.start()
    expect(request().quality).toEqual(QUALITY)
    expect(get()).toMatchObject({ isScreenSharing: true, localScreenStream: null })
  })

  it('desistiu no seletor: não abre o do Chromium', async () => {
    native.tryNativeLive.mockResolvedValueOnce({ status: 'cancelled' })
    const { share, get } = setup()
    await share.start()
    expect(rtc.getDisplayStream).not.toHaveBeenCalled()
    expect(get().isScreenSharing).toBe(false)
  })

  it('a chamada mudou enquanto começava: para a live', async () => {
    const { share, change, get } = setup()
    native.tryNativeLive.mockImplementationOnce(async () => {
      change({ callId: 'c2' })
      return onAir(null)
    })
    await share.start()
    expect(native.stopNativeLive).toHaveBeenCalled()
    expect(get().isScreenSharing).toBe(false)
  })

  it('troca de qualidade ao vivo vai para o motor', async () => {
    const { share, media, get } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(null))
    await share.start()
    // O que vale é o que o motor aceitou: sem a placa, 1440p60 vira 1080p30.
    const applied = { resolution: 'source', frameRate: 30 }
    native.setNativeLiveQuality.mockReturnValueOnce(applied)
    share.updateQuality({ resolution: '1440p', frameRate: 60 })
    expect(media.updateScreenQuality).not.toHaveBeenCalled()
    expect(get().screenShareQuality).toEqual(applied)
    request().onQuality(QUALITY)
    expect(get().screenShareQuality).toEqual(QUALITY)
  })

  it('não começou: o Chromium segue com a qualidade que o seletor mostrava', async () => {
    const { share } = setup()
    native.tryNativeLive.mockResolvedValueOnce({ status: 'fallback', quality: QUALITY })
    rtc.getDisplayStream.mockResolvedValue(fakeStream())
    await share.start()
    expect(rtc.getDisplayStream).toHaveBeenLastCalledWith(QUALITY)
    share.stop()
    // O motor estava desligado: vale o padrão do Chromium.
    await share.start()
    expect(rtc.getDisplayStream).toHaveBeenLastCalledWith(null)
  })

  it('caiu no meio: o Chromium assume com a mesma fonte, sem aviso', async () => {
    const { share, media, get, announce } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(fakeStream()))
    await share.start()
    const stream = fakeStream()
    rtc.getDisplayStream.mockResolvedValueOnce(stream)
    request().onEnded(CHROMIUM)
    await flush()
    expect(native.tryNativeLive).toHaveBeenCalledTimes(1)
    expect(audio.notePickedSource).toHaveBeenCalledWith('window:42:0')
    // Regressão: quem nunca mexeu na qualidade ia de Fonte 60 para 1080p30, sem aviso.
    expect(rtc.getDisplayStream).toHaveBeenCalledWith(QUALITY)
    expect(get().localScreenStream).toBe(stream)
    expect(media.publishScreen).toHaveBeenCalledWith(stream)
    expect(showToast.error).not.toHaveBeenCalled()
    // Regressão: anunciar o fim tirava quem assiste do destaque e zerava os espectadores.
    expect(announce.mock.calls.map(([, active]) => active)).not.toContain(false)
    expect(get().screenSharers).toContain('eu')
  })

  // Regressão: reconectar ao servidor no meio da troca anunciava o fim da live.
  it('reconectei enquanto o Chromium assumia: a live segue no ar para a sala', async () => {
    const { share, announce } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(fakeStream()))
    await share.start()
    let capture: (stream: MediaStream) => void = () => {}
    rtc.getDisplayStream.mockReturnValueOnce(new Promise((resolve) => (capture = resolve)))
    request().onEnded(CHROMIUM)
    await flush()
    share.sendState('c1')
    expect(announce).toHaveBeenLastCalledWith('c1', true)
    capture(fakeStream())
    await flush()
  })

  // Regressão: durante a troca o botão virava "Compartilhar", parar não fazia nada e a
  // tela voltava ao ar sozinha.
  it('parei enquanto o Chromium assumia: a captura dele é solta e a live acaba', async () => {
    const { share, get, media, announce } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(fakeStream()))
    await share.start()
    let capture: (stream: MediaStream) => void = () => {}
    rtc.getDisplayStream.mockReturnValueOnce(new Promise((resolve) => (capture = resolve)))
    request().onEnded(CHROMIUM)
    await flush()
    expect(get().isScreenSharing).toBe(true)
    share.stop()
    expect(get().isScreenSharing).toBe(false)
    share.sendState('c1')
    const late = fakeStream()
    capture(late)
    await flush()
    expect(late.getVideoTracks()[0].stop).toHaveBeenCalled()
    expect(media.publishScreen).not.toHaveBeenCalled()
    expect(get()).toMatchObject({ isScreenSharing: false, localScreenStream: null })
    expect(announce.mock.calls.map(([, active]) => active)).toEqual([true, false, false])
  })

  // Regressão: a captura era solta, e o app seguia mostrando e avisando que transmitia.
  it('a chamada foi refeita enquanto o Chromium assumia: a live acaba na nova também', async () => {
    const { share, get, change, media, announce } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(fakeStream()))
    await share.start()
    let capture: (stream: MediaStream) => void = () => {}
    rtc.getDisplayStream.mockReturnValueOnce(new Promise((resolve) => (capture = resolve)))
    request().onEnded(CHROMIUM)
    await flush()
    change({ callId: 'c2' })
    share.sendState('c2')
    capture(fakeStream())
    await flush()
    expect(media.publishScreen).not.toHaveBeenCalled()
    expect(get().isScreenSharing).toBe(false)
    expect(announce).toHaveBeenLastCalledWith('c2', false)
  })

  it('caiu no meio e o Chromium também não conseguiu: aí a live acabou para todos', async () => {
    const { share, get, announce } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(fakeStream()))
    await share.start()
    rtc.getDisplayStream.mockRejectedValueOnce(new Error('sem captura'))
    request().onEnded(CHROMIUM)
    await flush()
    expect(announce.mock.calls).toEqual([
      ['c1', true],
      ['c1', false]
    ])
    expect(get()).toMatchObject({
      isScreenSharing: false,
      localScreenStream: null,
      screenSharers: ['bia'],
      focusedScreenUserId: null
    })
  })

  // Regressão: a fonte entregue valia por 10 s, e a live seguinte saía com a janela
  // antiga sem abrir o seletor.
  it('o Chromium não assumiu: a fonte entregue não vale para a próxima live', async () => {
    const { share, change } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(null))
    await share.start()
    change({ canStream: false })
    request().onEnded(CHROMIUM)
    await flush()
    expect(rtc.getDisplayStream).not.toHaveBeenCalled()
    expect(cleanup.notifyScreenShareEnded).toHaveBeenCalledTimes(1)
    // Parou no instante em que a fonte era entregue: nem tenta assumir.
    request().onEnded(CHROMIUM)
    expect(cleanup.notifyScreenShareEnded).toHaveBeenCalledTimes(2)
  })

  // Regressão: a fonte entregue sobrava para a live seguinte, que saía pelo Chromium.
  it('caiu junto com a chamada: a próxima live volta a tentar o motor nativo', async () => {
    const { share, change } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(null))
    await share.start()
    change({ status: 'connecting' as CallState['status'] })
    request().onEnded(CHROMIUM)
    await flush()
    change({ status: 'active' })
    native.tryNativeLive.mockResolvedValueOnce(onAir(null))
    await share.start()
    expect(native.tryNativeLive).toHaveBeenCalledTimes(2)
    expect(rtc.getDisplayStream).not.toHaveBeenCalled()
  })

  it('caiu sem fonte guardada: avisa e pede a tela de novo; a janela fechou: só para', async () => {
    const { share, get } = setup()
    native.tryNativeLive.mockResolvedValueOnce(onAir(null))
    await share.start()
    request().onEnded({ next: 'nothing' })
    await flush()
    expect(get().isScreenSharing).toBe(false)
    expect(native.tryNativeLive).toHaveBeenCalledTimes(1)
    request().onEnded({ next: 'pickAgain', needsClick: true })
    await flush()
    expect(native.tryNativeLive).toHaveBeenCalledTimes(1)
    expect(showToast.error).toHaveBeenCalledTimes(1)
    request().onEnded({ next: 'pickAgain', needsClick: false })
    await flush()
    expect(native.tryNativeLive).toHaveBeenCalledTimes(2)
  })

  it('conectei a outra sala (ou à mesma de novo): a live nativa vai junto', async () => {
    const { share, media } = setup()
    const connection = media as unknown as CallMedia
    await share.publishPending(connection, 'c2')
    expect(native.followNativeLive).toHaveBeenCalledExactlyOnceWith(connection, 'c2')
    expect(media.publishScreen).not.toHaveBeenCalled()
  })

  it('conta ao servidor que estou transmitindo', () => {
    const { share, announce } = setup()
    native.nativeLiveActive.mockReturnValueOnce(true)
    share.sendState('c1')
    share.sendState('c1')
    expect(announce.mock.calls).toEqual([
      ['c1', true],
      ['c1', false]
    ])
  })
})

describe('foto da minha tela', () => {
  it('live nativa: da prévia do motor, e só para a chamada em que estou', async () => {
    const sharing = { isScreenSharing: true, localScreenStream: fakeStream() }
    snapshot.nativePreviewSnapshot.mockReturnValueOnce(Promise.resolve('NATIVA'))
    const { share } = setup(sharing)
    share.sendPreview('outra')
    share.sendPreview('c1')
    await flush()
    expect(api.putScreenPreview).toHaveBeenCalledExactlyOnceWith('c1', 'NATIVA')
    expect(snapshot.captureScreenPreview).not.toHaveBeenCalled()
  })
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
  it('parei enquanto publicava: ela sai da sala assim que chega', async () => {
    const stream = fakeStream()
    rtc.getDisplayStream.mockResolvedValueOnce(stream)
    const { share, media } = setup()
    let published = (): void => {}
    media.publishScreen.mockReturnValueOnce(new Promise((resolve) => (published = resolve)))
    const starting = share.start()
    await flush()
    share.stop()
    media.unpublish.mockClear()
    published()
    await starting
    expect(media.unpublish).toHaveBeenCalledExactlyOnceWith(stream)
  })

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
