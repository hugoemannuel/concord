import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  NativeLiveEncoder,
  NativeLiveEvent,
  NativeLiveStart
} from '../../../../../shared/nativeLive'
import { NativeLiveSession, type NativeLiveBridge, type NativeLiveDeps } from './nativeLiveSession'
import { takeScreenCodecChoice } from './screenCodecChoice'
import { CHROMIUM_PROFILE, NATIVE_PROFILE, nativeProfile } from './screenProfile'
import { takeLiveFailures, takeLiveStart } from './screenStartTelemetry'

const OUTBOUND = {
  id: 'OT1',
  type: 'outbound-rtp',
  kind: 'video',
  active: true,
  codecId: 'C1',
  mediaSourceId: 'S1',
  frameHeight: 1080,
  framesPerSecond: 30,
  bytesSent: 1000,
  qualityLimitationReason: 'none',
  encoderImplementation: 'VAAPI H264 Encoder',
  powerEfficientEncoder: true
}
const CODEC = { id: 'C1', type: 'codec', mimeType: 'video/H264' }

class FakeBridge implements NativeLiveBridge {
  started: NativeLiveStart[] = []
  qualities: NativeLiveStart['quality'][] = []
  stops = 0
  accept = true
  private listener: ((event: NativeLiveEvent) => void) | null = null

  async start(start: NativeLiveStart): Promise<boolean> {
    this.started.push(start)
    return this.accept
  }
  setQuality(quality: NativeLiveStart['quality']): void {
    this.qualities.push(quality)
  }
  stop(): void {
    this.stops++
  }
  onEvent(cb: (event: NativeLiveEvent) => void): () => void {
    this.listener = cb
    return () => (this.listener = null)
  }
  emit(event: NativeLiveEvent): void {
    this.listener?.(event)
  }
  get listening(): boolean {
    return this.listener !== null
  }
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
function setup(over: Partial<NativeLiveDeps> = {}) {
  const bridge = new FakeBridge()
  const deps: NativeLiveDeps = {
    bridge,
    url: 'wss://salinha.example',
    token: async () => ({ token: 'jwt', identity: 'eu:screen' }),
    simulcast: true,
    codec: 'auto',
    profile: CHROMIUM_PROFILE,
    surface: null,
    resume: false,
    onPreview: vi.fn(),
    onView: vi.fn(),
    onEnded: vi.fn(),
    ...over
  }
  const session = new NativeLiveSession(deps, { resolution: '1080p', frameRate: 30 })
  return { bridge, deps, session }
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- dublê de teste
async function startLive(over: Partial<NativeLiveDeps> = {}) {
  const ctx = setup(over)
  const started = ctx.session.start()
  await flush()
  ctx.bridge.emit({ event: 'capturing', width: 2560, height: 1440 })
  ctx.bridge.emit({ event: 'published', codec: 'h264', audio: false })
  expect(await started).toBe('started')
  return ctx
}

describe('NativeLiveSession', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }))
  afterEach(() => vi.useRealTimers())

  it('pede o token, manda o degrau do preset e fica no ar ao publicar', async () => {
    const { bridge, session } = await startLive()
    expect(bridge.started[0]).toEqual({
      url: 'wss://salinha.example',
      token: 'jwt',
      quality: { width: 1920, height: 1080, fps: 30, maxBitrate: 4_500_000 },
      simulcast: true,
      audio: false,
      codec: 'auto',
      preview: false,
      resume: false
    })
    expect(session.previewFromServer).toBe(true)
    expect(session.identity).toBe('eu:screen')
    expect(session.live).toBe(true)
  })

  it('seletor fechado: cancelado (sem cair para o Chromium)', async () => {
    const { bridge, session } = setup()
    const started = session.start()
    await flush()
    bridge.emit({ event: 'error', code: 'capture_denied', message: '' })
    bridge.emit({ event: 'ended', reason: 'capture_denied' })
    expect(await started).toBe('cancelled')
    expect(bridge.listening).toBe(false)
  })

  it('falhou antes de publicar (sala, encoder, helper): failed', async () => {
    const { bridge, session } = setup()
    const started = session.start()
    await flush()
    bridge.emit({ event: 'error', code: 'connect_failed', message: 'x' })
    bridge.emit({ event: 'ended', reason: 'publish_failed' })
    expect(await started).toBe('failed')
  })

  it('a sala caiu ou alguém tirou a live antes de publicar: o motor não tem culpa', async () => {
    for (const reason of ['disconnected', 'removed', 'stopped']) {
      const { bridge, session } = setup()
      const started = session.start()
      await flush()
      bridge.emit({ event: 'ended', reason })
      expect(await started).toBe('failed')
      expect(session.engineFault, reason).toBe(false)
    }
  })

  // O driver reiniciou, a placa sumiu: a live de quem assiste ficava parada no último quadro.
  it('o codificador parou no meio da live: falha do motor, e o Chromium assume', async () => {
    const { bridge, deps, session } = await startLive()
    bridge.emit({ event: 'error', code: 'encoder_failed', message: 'encoder parou' })
    bridge.emit({ event: 'ended', reason: 'encoder_failed' })
    expect(deps.onEnded).toHaveBeenCalledWith('failed')
    expect(session.engineFault).toBe(true)
  })

  it('sem token ou helper que não abre: failed', async () => {
    const noToken = setup({ token: () => Promise.reject(new Error('403')) })
    expect(await noToken.session.start()).toBe('failed')
    expect(noToken.session.engineFault).toBe(false)
    const closed = setup()
    closed.bridge.accept = false
    expect(await closed.session.start()).toBe('failed')
    expect(closed.session.engineFault).toBe(true)
    // Não há processo para parar: o stop esqueceria a fonte que o Chromium vai usar.
    expect(closed.bridge.stops).toBe(0)
  })

  it('parar enquanto o seletor está aberto: cancelado', async () => {
    const { bridge, session } = setup()
    const started = session.start()
    await flush()
    session.stop()
    expect(await started).toBe('cancelled')
    expect(bridge.stops).toBe(1)
  })

  it('telemetria (ADR 0074): tempo até o ar, o motor e a fonte da live', async () => {
    takeLiveStart()
    takeScreenCodecChoice()
    const { bridge, session } = await startLive()
    expect(takeLiveStart()).not.toBeNull()
    expect(takeScreenCodecChoice()).toBeNull()
    bridge.emit({ event: 'stats', stats: [OUTBOUND, CODEC] })
    expect(takeScreenCodecChoice()).toBe('nativo: h264 placa')
    bridge.emit({ event: 'stats', stats: [OUTBOUND, CODEC] })
    expect(takeScreenCodecChoice()).toBeNull()
    expect(session.statsInput()?.source).toEqual({ width: 2560, height: 1440, surface: null })
  })

  it('telemetria: a live nativa que não começou anota o código do helper; desistir não', async () => {
    takeLiveFailures()
    const failed = setup()
    const started = failed.session.start()
    await flush()
    failed.bridge.emit({ event: 'error', code: 'connect_failed', message: 'x' })
    failed.bridge.emit({ event: 'ended', reason: 'publish_failed' })
    await started
    const denied = setup()
    const cancelled = denied.session.start()
    await flush()
    denied.bridge.emit({ event: 'error', code: 'capture_denied', message: '' })
    denied.bridge.emit({ event: 'ended', reason: 'capture_denied' })
    await cancelled
    expect(takeLiveFailures().map((e) => e.detail)).toEqual(['nativo · connect_failed'])
  })

  it('troca de degrau ao vivo cabe na fonte e vai ao helper', async () => {
    const { bridge, session } = await startLive()
    session.setQuality({ resolution: '720p', frameRate: 60 })
    expect(bridge.qualities.at(-1)).toEqual({
      width: 1280,
      height: 720,
      fps: 60,
      maxBitrate: 4_500_000
    })
  })

  it('estatísticas do helper viram o painel "Sua transmissão" e o codificador para o RPC', async () => {
    const { bridge, session } = await startLive()
    bridge.emit({ event: 'stats', stats: [OUTBOUND, CODEC] })
    const input = session.statsInput()
    expect(input).toMatchObject({ local: true, enabled: true, requestedFps: 30 })
    expect(input?.report.get('OT1')).toMatchObject(OUTBOUND)
    expect(session.encoderInfo()).not.toBeNull()
  })

  it('regressão: o tempo das estatísticas é o da chegada em ms (o helper manda µs)', async () => {
    const { bridge, session } = await startLive()
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_764_000_000_000)
    bridge.emit({
      event: 'stats',
      stats: [{ ...OUTBOUND, timestamp: 1_764_000_000_000_000 }, CODEC]
    })
    const first = session.statsInput()?.report.get('OT1') as { timestamp: number }
    now.mockReturnValue(1_764_000_002_000)
    bridge.emit({
      event: 'stats',
      stats: [{ ...OUTBOUND, timestamp: 1_764_000_002_000_000 }, CODEC]
    })
    const second = session.statsInput()?.report.get('OT1') as { timestamp: number }
    now.mockRestore()
    expect(first.timestamp).toBe(1_764_000_000_000)
    expect(second.timestamp - first.timestamp).toBe(2000)
  })

  it('o controlador de degraus lê o helper e manda o degrau de baixo', async () => {
    // Sem a camada extra, 1080p30 desce para 720p30 com a banda limitada.
    const { bridge, deps } = await startLive({ simulcast: false })
    expect(deps.onView).toHaveBeenCalledWith(expect.objectContaining({ step: 0 }))
    const limited = { ...OUTBOUND, qualityLimitationReason: 'bandwidth', targetBitrate: 500_000 }
    bridge.emit({ event: 'stats', stats: [limited, CODEC] })
    for (let i = 0; i < 10 && bridge.qualities.length === 0; i++) {
      await vi.advanceTimersByTimeAsync(2000)
    }
    expect(bridge.qualities.at(-1)).toMatchObject({ height: 720, fps: 30 })
  })

  it('acabou por falha depois de começar: avisa para cair no Chromium', async () => {
    const { bridge, deps } = await startLive()
    bridge.emit({ event: 'ended', reason: 'helper_exit' })
    expect(deps.onEnded).toHaveBeenCalledWith('failed')
    expect(deps.onView).toHaveBeenLastCalledWith(null)
  })

  it('a pessoa parou pelo sistema (fonte fechada): fim sem falha', async () => {
    const { bridge, deps, session } = await startLive()
    bridge.emit({ event: 'ended', reason: 'capture_ended' })
    expect(deps.onEnded).toHaveBeenCalledWith('clean')
    expect(session.statsInput()).toBeNull()
  })

  it('a sala caiu: não é culpa do motor', async () => {
    const { bridge, deps, session } = await startLive()
    bridge.emit({ event: 'ended', reason: 'disconnected' })
    expect(deps.onEnded).toHaveBeenCalledWith('dropped')
    expect(session.engineFault).toBe(false)
  })

  it('parar pelo app não avisa fim (quem parou já sabe)', async () => {
    const { bridge, deps, session } = await startLive()
    session.stop()
    bridge.emit({ event: 'ended', reason: 'stopped' })
    expect(bridge.stops).toBe(1)
    expect(deps.onEnded).not.toHaveBeenCalled()
  })
})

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

  it('nenhum codificador da placa abriu: segue com o que o processador faz', async () => {
    const { bridge, deps, session } = setup({ profile: NATIVE_PROFILE, surface: 'window' })
    session.setQuality({ resolution: 'source', frameRate: 60 })
    const started = session.start()
    await flush()
    bridge.emit({ event: 'published', codec: 'vp9', audio: true })
    await started
    bridge.emit({ event: 'capturing', width: 3840, height: 2160 })
    const cpu = { width: 1920, height: 1080, fps: 30, maxBitrate: 5_000_000 }
    expect(bridge.qualities.at(-1)).toEqual(cpu)
    expect(deps.onView).toHaveBeenLastCalledWith(expect.objectContaining({ chosen: '1080p 30' }))
  })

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
    expect(takeScreenCodecChoice()).toBe('nativo: h265 placa | som: janela')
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
