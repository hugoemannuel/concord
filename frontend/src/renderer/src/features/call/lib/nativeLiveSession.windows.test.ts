import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NativeLiveEncoder, NativeLiveEvent } from '../../../../../shared/nativeLive'
import { CODEC, flush, OUTBOUND, setup } from './nativeLiveSession.fakes'
import { takeScreenCodecChoice } from './screenCodecChoice'
import { NATIVE_PROFILE, nativeProfile } from './screenProfile'

describe('NativeLiveSession no Windows (fonte escolhida no app)', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }))
  afterEach(() => vi.useRealTimers())

  const LAYERS = [
    { ...OUTBOUND, id: 'Q', rid: 'q', frameHeight: 720 },
    { ...OUTBOUND, id: 'F', rid: 'f' },
    { ...CODEC, mimeType: 'video/H265' }
  ]

  /** No Windows o helper publica e só depois diz o tamanho da fonte. */
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
  async function startWindows(
    size = { width: 1920, height: 1080 },
    stats: NativeLiveEvent | null = null
  ) {
    const ctx = setup({ profile: NATIVE_PROFILE, surface: 'window', codec: 'h265' })
    const started = ctx.session.start()
    await flush()
    ctx.bridge.emit({ event: 'published', codec: 'h265', audio: true })
    expect(await started).toBe('started')
    if (stats) ctx.bridge.emit(stats)
    ctx.bridge.emit({ event: 'capturing', ...size })
    return ctx
  }

  it('pede som e o codec escolhido; a prévia só quando o tile aparece', async () => {
    const { bridge, session } = await startWindows()
    expect(bridge.started[0]).toMatchObject({ audio: true, codec: 'h265', preview: false })
    expect(session.previewFromServer).toBe(false)
  })

  it('o bitrate da Fonte se ajusta quando o tamanho dela chega, e os degraus também', async () => {
    const { bridge, deps, session } = await startWindows()
    session.setQuality({ resolution: 'source', frameRate: 60 })
    const { presets } = NATIVE_PROFILE
    const sent = (maxBitrate: number): object => ({ ...presets.source.box, fps: 60, maxBitrate })
    expect(bridge.qualities.at(-1)).toEqual(sent(presets['1080p'].bitrate[60]))
    bridge.emit({ event: 'capturing', width: 3840, height: 2160 })
    expect(bridge.qualities.at(-1)).toEqual(sent(presets.source.bitrate[60]))
    expect(deps.onView).toHaveBeenLastCalledWith(expect.objectContaining({ chosen: '2160p 60' }))
  })

  // Regressão: o app não sabia até onde ia o codificador que abriu. Sem lugar na placa, um
  // processador forte ficava em 30 fps, e com um fraco a tela dizia 1080p numa live em 720p.
  it.each([
    ['h264', 1920, 1088, 60, 8_000_000],
    ['vp9', 1920, 1080, 60, 8_000_000],
    ['vp9', 1920, 1080, 30, 5_000_000],
    ['vp9', 1280, 720, 60, 4_500_000]
  ])(
    'o codificador que abriu (%s) só vai até %ix%i a %i fps: a live e as opções param aí',
    async (codec, width, height, fps, maxBitrate) => {
      const { bridge, deps, session } = setup({ profile: NATIVE_PROFILE, surface: 'window' })
      session.setQuality({ resolution: 'source', frameRate: 60 })
      const started = session.start()
      await flush()
      bridge.emit({ event: 'published', codec, audio: true, max: { width, height, fps } })
      await started
      bridge.emit({ event: 'capturing', width: 3840, height: 2160 })
      expect(bridge.qualities.at(-1)).toEqual({ width, height, fps, maxBitrate })
      const lines = height > 1000 ? 1080 : 720
      expect(deps.onView).toHaveBeenLastCalledWith(
        expect.objectContaining({ chosen: `${lines}p ${fps}` })
      )
      expect(session.profile.resolutions).not.toContain('1440p')
    }
  )

  // Regressão: ao publicar, o perfil do processador era refeito com o limite de 30.
  it.each([
    ['1080p', 1080],
    ['720p', 720]
  ] as const)(
    'sem codificador na placa, %s a 60 fps segue a 60 no ar',
    async (resolution, height) => {
      const width = (height * 16) / 9
      const cpu: NativeLiveEncoder = {
        codec: 'vp9',
        hardware: false,
        maxWidth: width,
        maxHeight: height,
        maxFps: 60
      }
      const profile = nativeProfile([cpu])
      const { bridge, session } = setup({ profile, surface: 'window' })
      session.setQuality({ resolution, frameRate: 60 })
      const started = session.start()
      await flush()
      bridge.emit({ event: 'published', codec: 'vp9', audio: true })
      await started
      bridge.emit({ event: 'capturing', width: 1920, height: 1080 })
      expect(session.quality).toEqual({ resolution, frameRate: 60 })
      expect(bridge.qualities.every(({ fps }) => fps === 60)).toBe(true)
    }
  )

  // Regressão: na troca de chamada, o fim da live antiga era lido como falha da nova.
  it('só escuta o helper depois que ele abriu para esta live', async () => {
    const { bridge, session } = setup({ profile: NATIVE_PROFILE, surface: 'window' })
    let accept: () => void = () => {}
    bridge.start = () => new Promise((resolve) => (accept = () => resolve(true)))
    const started = session.start()
    await flush()
    bridge.emit({ event: 'ended', reason: 'disconnected' })
    accept()
    await flush()
    bridge.emit({ event: 'published', codec: 'h265', audio: true })
    expect(await started).toBe('started')
  })

  // Regressão: a troca ia para o helper da live anterior, que estava saindo.
  it('troca de qualidade antes de o helper abrir: ele a recebe ao entrar no ar', async () => {
    const { bridge, session } = setup({ profile: NATIVE_PROFILE, surface: 'window' })
    let accept: () => void = () => {}
    bridge.start = () => new Promise((resolve) => (accept = () => resolve(true)))
    const started = session.start()
    await flush()
    session.setQuality({ resolution: '720p', frameRate: 30 })
    bridge.qualities.length = 0
    accept()
    await flush()
    bridge.emit({ event: 'published', codec: 'h265', audio: true })
    await started
    expect(bridge.qualities).toEqual([expect.objectContaining({ height: 720, fps: 30 })])
  })

  it('telemetria e painel: o codec, a placa, o som e o tipo da fonte', async () => {
    takeScreenCodecChoice()
    const { bridge, session } = await startWindows()
    bridge.emit({ event: 'stats', stats: LAYERS })
    expect(takeScreenCodecChoice()).toBe('nativo: h265 placa | som: janela | pediu: h265')
    expect(session.statsInput()?.source).toMatchObject({ surface: 'window' })
    expect(session.encoderInfo()?.encoders[0]).toMatchObject({ codec: 'H265', backup: false })
  })

  it('sem a camada de 720p (codec numa camada só), desce até 720p', async () => {
    const limited = { ...OUTBOUND, qualityLimitationReason: 'bandwidth', targetBitrate: 500_000 }
    const { bridge } = await startWindows(undefined, { event: 'stats', stats: [limited, CODEC] })
    for (let i = 0; i < 20 && bridge.qualities.at(-1)?.height !== 720; i++)
      await vi.advanceTimersByTimeAsync(2000)
    expect(bridge.qualities.at(-1)).toMatchObject({ height: 720 })
  })

  it('a janela mudou de tamanho com a qualidade reduzida: continua no degrau em que está', async () => {
    const limited = { ...OUTBOUND, qualityLimitationReason: 'bandwidth', targetBitrate: 500_000 }
    const { bridge, deps } = await startWindows(undefined, {
      event: 'stats',
      stats: [limited, CODEC]
    })
    for (let i = 0; i < 20 && bridge.qualities.at(-1)?.height !== 720; i++)
      await vi.advanceTimersByTimeAsync(2000)
    bridge.emit({ event: 'capturing', width: 2560, height: 1440 })
    expect(bridge.qualities.at(-1)).toMatchObject({ height: 720 })
    expect(deps.onView).toHaveBeenLastCalledWith(expect.objectContaining({ reduced: true }))
  })

  it('as imagens da prévia vão para quem pediu; janela minimizada é aviso do main', async () => {
    const { bridge, deps } = await startWindows()
    const image = { event: 'preview' as const, jpeg: 'AAAA', width: 640, height: 360 }
    bridge.emit(image)
    bridge.emit({ event: 'source', minimized: true })
    expect(deps.onPreview).toHaveBeenCalledExactlyOnceWith(image)
  })

  it('outra sessão assume a live: esta para de ouvir sem parar o helper', async () => {
    const { bridge, deps, session } = await startWindows()
    session.detach()
    expect(bridge.listening).toBe(false)
    expect(bridge.stops).toBe(0)
    expect(deps.onEnded).not.toHaveBeenCalled()
    const starting = setup({ surface: 'window' })
    const started = starting.session.start()
    await flush()
    starting.session.detach()
    expect(await started).toBe('cancelled')
  })
})
