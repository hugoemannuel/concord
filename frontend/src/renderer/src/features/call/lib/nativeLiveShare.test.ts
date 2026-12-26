import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NativeLiveEvent, NativeLivePick } from '../../../../../shared/nativeLive'

vi.mock('../api/calls', () => ({
  getScreenToken: vi.fn(async () => ({ token: 'jwt', identity: 'eu:screen' }))
}))
vi.mock('../../../shared/lib/config', () => ({ LIVEKIT_URL: 'wss://salinha.example' }))
const windowAudio = vi.hoisted(() => ({ notePickedSource: vi.fn() }))
vi.mock('./windowAudio', () => windowAudio)
const cleanup = vi.hoisted(() => ({ notifyScreenShareEnded: vi.fn() }))
vi.mock('./screenCleanup', () => cleanup)
vi.mock('./nativeLivePreview', () => ({
  NativeLivePreview: class {
    stream = { previa: true }
    push = vi.fn()
    renew = vi.fn()
    stop = vi.fn()
  }
}))

import { getScreenToken } from '../api/calls'
import { useNativeLiveStore } from '../store/nativeLiveStore'
import {
  followNativeLive,
  nativeLiveActive,
  nativeLivePreview,
  setNativeLiveQuality,
  stopNativeLive,
  tryNativeLive,
  type NativeShareRequest,
  type NativeShareResult
} from './nativeLiveShare'
import { takeEngineEvents } from './liveEngineLog'
import type { CallMedia } from './livekit'
import { NATIVE_PROFILE, softwareProfile } from './screenProfile'

const listeners = new Set<(event: NativeLiveEvent) => void>()
const bridge = {
  availability: vi.fn(),
  pick: vi.fn(async (): Promise<NativeLivePick> => ({ status: 'picked', kind: 'window' })),
  start: vi.fn(async () => true),
  setQuality: vi.fn(),
  setPreview: vi.fn(),
  handOver: vi.fn(async (): Promise<string | null> => 'window:42:0'),
  stop: vi.fn(),
  onEvent: vi.fn((cb: (event: NativeLiveEvent) => void) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  })
}
const emit = (event: NativeLiveEvent): void => [...listeners].forEach((listener) => listener(event))
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))
/** O que a telemetria fica sabendo do motor (ADR 0136). */
const told = (): string[] => takeEngineEvents().map((e) => `${e.type}: ${e.detail}`)
const publish = (codec = 'h264'): void => emit({ event: 'published', codec, audio: true })

type FakeMedia = CallMedia & { setNativeScreen: ReturnType<typeof vi.fn> }
const media = (): FakeMedia => ({ setNativeScreen: vi.fn() }) as unknown as FakeMedia
const QUALITY = { resolution: '1080p', frameRate: 30 } as const
const BEST = { resolution: 'source', frameRate: 60 } as const
/** Regressão: sem a qualidade, quem nunca mexeu nela ia de Fonte 60 para 1080p30. */
const CHROMIUM = { next: 'chromium', sourceId: 'window:42:0', quality: BEST } as const

function available(picker: boolean, auto = true, pref: boolean | null = null): void {
  const hardware = {
    codec: 'h265' as const,
    hardware: true,
    maxWidth: 8192,
    maxHeight: 8192,
    maxFps: 60
  }
  const availability = { available: true, auto, picker, encoders: picker ? [hardware] : [] }
  useNativeLiveStore.getState().noteGood()
  useNativeLiveStore.setState({
    pref,
    failed: false,
    availability,
    load: async () => availability
  })
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function request(over: Partial<NativeShareRequest> = {}) {
  const onEnded = vi.fn()
  const m = media()
  const onQuality = vi.fn()
  const base = { callId: 'c1', quality: QUALITY, media: m, isCurrent: () => true }
  return { ...base, onEnded, onQuality, ...over }
}

async function goLive(req: NativeShareRequest, codec?: string): Promise<NativeShareResult> {
  const result = tryNativeLive(req)
  await flush()
  publish(codec)
  return result
}

beforeEach(() => {
  vi.stubGlobal('window', { api: { nativeLive: bridge } })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
})
afterEach(async () => {
  stopNativeLive(null)
  // Uma fonte entregue ao Chromium num teste não pode valer no seguinte.
  vi.stubGlobal('window', {})
  await tryNativeLive(request())
  listeners.clear()
  takeEngineEvents()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('tryNativeLive no Linux (seletor do sistema)', () => {
  it('sem o motor (AMD no automático): segue pelo Chromium sem abrir o helper', async () => {
    available(false, false)
    expect(await tryNativeLive(request())).toEqual({ status: 'fallback' })
    expect(bridge.start).not.toHaveBeenCalled()
    expect(bridge.pick).not.toHaveBeenCalled()
  })

  it('no ar: a CallMedia passa a conhecer a live; a prévia é a que volta do servidor', async () => {
    available(false)
    const req = request()
    expect(await goLive(req)).toEqual({ status: 'started', quality: QUALITY, stream: null })
    expect(req.media.setNativeScreen).toHaveBeenCalledWith(
      expect.objectContaining({ identity: 'eu:screen', previewFromServer: true })
    )
    expect(nativeLiveActive()).toBe(true)
    const next = { resolution: '720p', frameRate: 30 } as const
    expect(setNativeLiveQuality(next)).toEqual(next)
    expect(bridge.setQuality).toHaveBeenCalled()
    const own = {} as MediaStream
    expect(nativeLivePreview({ eu: own }, 'eu')).toEqual({ localScreenStream: own })
  })

  // Regressão: uma falha só tirava o motor até o app reabrir.
  it('falhou ao começar: Chromium; a próxima tenta de novo, e só falhas seguidas param', async () => {
    available(false, true, true)
    for (let time = 0; time < 2; time++) {
      const result = tryNativeLive(request())
      await flush()
      emit({ event: 'error', code: 'publish_failed', message: 'x' })
      emit({ event: 'ended', reason: 'publish_failed' })
      expect(await result).toEqual({ status: 'fallback', quality: QUALITY })
    }
    expect(bridge.start).toHaveBeenCalledTimes(2)
    bridge.start.mockClear()
    expect(await tryNativeLive(request())).toEqual({ status: 'fallback' })
    expect(bridge.start).not.toHaveBeenCalled()
    useNativeLiveStore.getState().setPref(true)
    expect(useNativeLiveStore.getState().failed).toBe(false)
  })

  it('a sala caiu: sem a fonte guardada, falta escolher a tela de novo', async () => {
    available(false)
    bridge.handOver.mockResolvedValueOnce(null)
    const req = request()
    await goLive(req)
    emit({ event: 'ended', reason: 'disconnected' })
    await flush()
    expect(req.onEnded).toHaveBeenCalledExactlyOnceWith({ next: 'pickAgain', needsClick: false })
    expect(useNativeLiveStore.getState()).toMatchObject({ failed: false, live: null })
  })
})

describe('tryNativeLive no Windows (seletor do app)', () => {
  beforeEach(() => available(true))

  it('escolhe a fonte sem getDisplayMedia; a qualidade é a do motor nativo', async () => {
    const result = await goLive(request({ quality: null }))
    expect(result).toEqual({
      status: 'started',
      quality: { resolution: 'source', frameRate: 60 },
      stream: { previa: true }
    })
    expect(bridge.start).toHaveBeenCalledWith(
      expect.objectContaining({ audio: true, codec: 'auto', resume: false })
    )
    // A prévia é a do helper: a minha live não volta do servidor.
    expect(nativeLivePreview({ eu: {} as MediaStream }, 'eu')).toBeNull()
  })

  it('fechou o seletor, ou a chamada acabou com ele aberto: nada acontece', async () => {
    bridge.pick.mockResolvedValueOnce({ status: 'cancelled' })
    expect(await tryNativeLive(request())).toEqual({ status: 'cancelled' })
    expect(await tryNativeLive(request({ isCurrent: () => false }))).toEqual({
      status: 'cancelled'
    })
    expect(bridge.start).not.toHaveBeenCalled()
    bridge.pick.mockResolvedValueOnce({ status: 'missing' })
    await expect(tryNativeLive(request())).rejects.toThrow()
  })

  it('desligou o motor no seletor: o Chromium usa a fonte já escolhida', async () => {
    bridge.pick.mockImplementationOnce(async () => {
      useNativeLiveStore.setState({ pref: false })
      return { status: 'picked', kind: 'window' }
    })
    expect(await tryNativeLive(request())).toEqual({ status: 'fallback' })
    expect(bridge.start).not.toHaveBeenCalled()
    expect(bridge.handOver).toHaveBeenCalledTimes(1)
    expect(windowAudio.notePickedSource).toHaveBeenCalledWith('window:42:0')
    expect(told()).toEqual(['motor_nao_usado: desligado'])
  })

  it('o motor não começou: Chromium com a mesma fonte, sem esquecer dela', async () => {
    bridge.start.mockResolvedValueOnce(false)
    expect(await tryNativeLive(request())).toEqual({ status: 'fallback', quality: BEST })
    expect(bridge.handOver).toHaveBeenCalledTimes(1)
    expect(bridge.stop).not.toHaveBeenCalled()
  })

  it('uma live que deu certo no meio zera a conta das falhas', async () => {
    const fail = async (): Promise<void> => {
      bridge.start.mockResolvedValueOnce(false)
      await tryNativeLive(request())
    }
    await fail()
    const req = request()
    await goLive(req)
    stopNativeLive(req.media)
    await fail()
    expect(useNativeLiveStore.getState().failed).toBe(false)
    await fail()
    expect(useNativeLiveStore.getState().failed).toBe(true)
    expect(told()).toEqual(Array(3).fill('motor_caiu: ao iniciar · recusou · 0 s'))
    await tryNativeLive(request())
    expect(told()).toEqual(['motor_nao_usado: falhou antes'])
  })

  it('caiu depois de muito tempo no ar: é a primeira falha, não a segunda', async () => {
    bridge.start.mockResolvedValueOnce(false)
    await tryNativeLive(request())
    const clock = vi.spyOn(Date, 'now')
    await goLive(request())
    clock.mockReturnValue(Date.now() + 6 * 60_000)
    emit({ event: 'ended', reason: 'helper_exit' })
    await flush()
    clock.mockRestore()
    expect(useNativeLiveStore.getState().failed).toBe(false)
  })

  it('caiu no meio: segue pelo Chromium com a mesma fonte, sem abrir o seletor', async () => {
    const req = request()
    await goLive(req)
    emit({ event: 'error', code: 'encoder_failed', message: 'o driver de vídeo travou' })
    emit({ event: 'ended', reason: 'encoder_failed' })
    await flush()
    expect(req.onEnded).toHaveBeenCalledExactlyOnceWith(CHROMIUM)
    expect(nativeLiveActive()).toBe(false)
    expect(told()).toEqual(['motor_caiu: no ar · encoder_failed · 0 s · o driver de vídeo travou'])
  })

  // Regressão: a fonte entregue valia por 10 s, e a live seguinte saía com ela sem seletor.
  it('parei enquanto a fonte era entregue ao Chromium: ela não vale para a próxima', async () => {
    let deliver: (id: string) => void = () => {}
    bridge.handOver.mockReturnValueOnce(new Promise((resolve) => (deliver = resolve)))
    const req = request()
    await goLive(req)
    emit({ event: 'ended', reason: 'helper_exit' })
    await flush()
    stopNativeLive(req.media)
    expect(cleanup.notifyScreenShareEnded).not.toHaveBeenCalled()
    deliver('window:42:0')
    await flush()
    expect(cleanup.notifyScreenShareEnded).toHaveBeenCalledTimes(1)
    expect(req.onEnded).not.toHaveBeenCalled()
  })

  it('1440p não existe no Chromium: ele segue na Fonte, que lá vai até 1440p', async () => {
    const req = request()
    await goLive(req)
    setNativeLiveQuality({ resolution: '1440p', frameRate: 60 })
    emit({ event: 'ended', reason: 'helper_exit' })
    await flush()
    expect(req.onEnded).toHaveBeenCalledExactlyOnceWith(CHROMIUM)
  })

  // Regressão: a tela mostrava Fonte 60 com 1080p30 saindo, e escolher 1440p não fazia nada.
  it('a placa não abriu na hora: valem a qualidade e as opções do processador', async () => {
    const cpu = { resolution: 'source', frameRate: 30 }
    expect(await goLive(request(), 'vp9')).toMatchObject({ status: 'started', quality: cpu })
    expect(useNativeLiveStore.getState().live).toEqual(softwareProfile(NATIVE_PROFILE))
    expect(setNativeLiveQuality({ resolution: '1440p', frameRate: 60 })).toEqual(cpu)
  })

  it('recomeçou sem lugar na placa: a tela fica sabendo da qualidade nova', async () => {
    const req = request()
    await goLive(req)
    expect(useNativeLiveStore.getState().live).toBe(NATIVE_PROFILE)
    emit({ event: 'ended', reason: 'disconnected' })
    await flush()
    publish('vp9')
    await flush()
    expect(req.onQuality).toHaveBeenCalledExactlyOnceWith({ resolution: 'source', frameRate: 30 })
  })

  it('caiu sem fonte guardada: o seletor do app só abre com um clique', async () => {
    bridge.handOver.mockResolvedValueOnce(null)
    const req = request()
    await goLive(req)
    emit({ event: 'ended', reason: 'helper_exit' })
    await flush()
    expect(req.onEnded).toHaveBeenCalledExactlyOnceWith({ next: 'pickAgain', needsClick: true })
  })

  // Regressão: a placa demorava a responder, o clique vencia e aparecia um erro.
  it('a placa demora a responder: esta live vai pelo Chromium enquanto o clique vale', async () => {
    vi.useFakeTimers()
    useNativeLiveStore.setState({ load: () => new Promise(() => {}) })
    const result = tryNativeLive(request())
    await vi.advanceTimersByTimeAsync(3000)
    vi.useRealTimers()
    expect(await result).toEqual({ status: 'fallback' })
    expect(bridge.pick).not.toHaveBeenCalled()
    expect(told()).toEqual(['motor_nao_usado: consulta demorou'])
  })

  it('a janela fechou ou a permissão foi tirada: só para', async () => {
    for (const reason of ['capture_ended', 'removed']) {
      const req = request()
      await goLive(req)
      emit({ event: 'ended', reason })
      await flush()
      expect(req.onEnded).toHaveBeenCalledExactlyOnceWith({ next: 'nothing' })
    }
    expect(bridge.handOver).not.toHaveBeenCalled()
    expect(useNativeLiveStore.getState().failed).toBe(false)
  })

  it('a sala caiu: recomeça uma vez com a mesma fonte; de novo em seguida, Chromium', async () => {
    const req = request()
    await goLive(req)
    emit({ event: 'ended', reason: 'disconnected' })
    await flush()
    expect(bridge.start).toHaveBeenLastCalledWith(expect.objectContaining({ resume: true }))
    expect(nativeLiveActive()).toBe(true)
    publish()
    await flush()
    expect(req.onEnded).not.toHaveBeenCalled()
    expect(told()).toEqual(['motor_recomecou: no ar · disconnected · 0 s'])
    emit({ event: 'ended', reason: 'disconnected' })
    await flush()
    expect(req.onEnded).toHaveBeenCalledExactlyOnceWith(CHROMIUM)
    // Foi a rede: a próxima live tenta o motor nativo.
    expect(useNativeLiveStore.getState().failed).toBe(false)
  })
})

describe('followNativeLive (conectei a uma sala de voz)', () => {
  beforeEach(() => available(true))

  it('a mesma chamada de novo: a conexão nova conhece a live, que segue no ar', async () => {
    await goLive(request())
    const again = media()
    followNativeLive(again, 'c1')
    expect(again.setNativeScreen).toHaveBeenCalledWith(
      expect.objectContaining({ identity: 'eu:screen' })
    )
    expect(bridge.start).toHaveBeenCalledTimes(1)
  })

  it('outra chamada: recomeça nela com a mesma fonte', async () => {
    await goLive(request())
    const next = media()
    followNativeLive(next, 'c2')
    await flush()
    publish()
    await flush()
    expect(getScreenToken).toHaveBeenLastCalledWith('c2')
    expect(bridge.start).toHaveBeenLastCalledWith(expect.objectContaining({ resume: true }))
    expect(next.setNativeScreen).toHaveBeenCalledWith(expect.objectContaining({ live: true }))
    expect(bridge.stop).not.toHaveBeenCalled()
  })

  it('outra chamada com a live ainda começando: desiste dela', async () => {
    const result = tryNativeLive(request())
    await flush()
    followNativeLive(media(), 'c2')
    expect(await result).toEqual({ status: 'cancelled' })
    expect(bridge.stop).toHaveBeenCalledTimes(1)
  })

  it('no Linux a fonte é do seletor do sistema: falta escolher de novo', async () => {
    available(false)
    const req = request()
    await goLive(req)
    followNativeLive(media(), 'c2')
    expect(req.onEnded).toHaveBeenCalledExactlyOnceWith({ next: 'pickAgain', needsClick: false })
    expect(bridge.stop).toHaveBeenCalledTimes(1)
  })
})

describe('nativeLivePreview', () => {
  it('sem live nativa: não mexe na prévia', () => {
    expect(nativeLivePreview({}, 'eu')).toBeNull()
  })
})
