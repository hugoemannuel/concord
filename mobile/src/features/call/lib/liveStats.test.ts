import { liveStatsView } from './liveStats'

const report = (...stats: Record<string, unknown>[]) => new Map(stats.map((s, i) => [String(s.id ?? i), s]))
const input = (stat: Record<string, unknown>, streamState = 'active') => ({
  report: report({ id: 'c', type: 'codec', mimeType: 'video/H264' }, { kind: 'video', codecId: 'c', ...stat }),
  streamState,
  requestedFps: null
})
const values = (view: { rows: { label: string; value: string }[] }) => Object.fromEntries(view.rows.map((r) => [r.label, r.value]))

describe('liveStatsView', () => {
  it('a minha transmissão: taxa do intervalo, codec e o que segura a qualidade', () => {
    const stat = { type: 'outbound-rtp', bytesSent: 0, timestamp: 0, framesPerSecond: 29.6, frameWidth: 720, frameHeight: 1600, encoderImplementation: 'c2.qti.avc.encoder', qualityLimitationReason: 'bandwidth' }
    const first = liveStatsView(true, input(stat), null)
    expect(values(first.view)).toEqual({ Quadros: '30 fps', Resolução: '720×1600', Taxa: '—', Codec: 'H.264 · Hardware', Limitação: 'Banda' })
    const next = liveStatsView(true, input({ ...stat, bytesSent: 250_000, timestamp: 1000 }), first.sample)
    expect(values(next.view).Taxa).toBe('2 Mbps')
  })

  it('a que assisto: perda do intervalo, jitter e congelamentos', () => {
    const stat = { type: 'inbound-rtp', bytesReceived: 10, timestamp: 0, packetsReceived: 100, packetsLost: 0, jitter: 0.0124, framesDropped: 3, freezeCount: 2, totalFreezesDuration: 1.25 }
    const first = liveStatsView(false, input(stat), null)
    const next = liveStatsView(false, input({ ...stat, timestamp: 1000, bytesReceived: 20, packetsReceived: 195, packetsLost: 5 }), first.sample)
    expect(values(next.view)).toMatchObject({ Taxa: '< 0,1 Mbps', Perda: '5%', Jitter: '12 ms', Descartados: '3', Congelamentos: '2 (1,3 s)', Resolução: '—', Codec: 'H.264' })
  })

  it('avisa quando não há o que mostrar', () => {
    expect(liveStatsView(false, null, null).view.status).toBe('Transmissão indisponível')
    expect(liveStatsView(false, { report: new Map(), streamState: 'active', requestedFps: null }, null).view.status).toBe('Ainda sem dados')
    expect(liveStatsView(false, input({ type: 'inbound-rtp' }, 'paused'), null).view.status).toBe('Pausada pela sua conexão')
    expect(liveStatsView(true, input({ type: 'outbound-rtp', active: false }), null).view).toMatchObject({ status: 'Envio pausado: ninguém está vendo a live agora', rows: [{ value: '0 fps' }, {}, {}, {}, {}] })
  })
})
