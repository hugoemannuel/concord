import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CODEC, flush, OUTBOUND, setup, startLive } from './nativeLiveSession.fakes'
import { takeScreenCodecChoice } from './screenCodecChoice'
import { takeLiveFailures, takeLiveStart } from './screenStartTelemetry'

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
