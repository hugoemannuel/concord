import { callSample } from './telemetryCall'
import { statsReport as report } from './testReport'

type Stats = Parameters<typeof report>[0]

/** Duas leituras: a amostra da segunda. */
const between = (first: Stats, second: Stats) => callSample(report(second), callSample(report(first), null).counters).sample

const voice = (t: number, extra: Record<string, unknown>, id: string) => ({ id, type: 'inbound-rtp', kind: 'audio', timestamp: t, ...extra })

describe('callSample', () => {
  it('voz: RTT, jitter e transporte; a perda só com duas leituras', () => {
    const r = report({
      t1: { type: 'transport', selectedCandidatePairId: 'p1' },
      p1: { type: 'candidate-pair', localCandidateId: 'l1', currentRoundTripTime: 0.08 },
      l1: { type: 'local-candidate', protocol: 'udp', candidateType: 'relay' },
      r1: { type: 'remote-inbound-rtp', kind: 'audio', fractionLost: 0.05, jitter: 0.02, timestamp: 5000 }
    })
    expect(callSample(r, null).sample).toMatchObject({ transport: 'relay', rtt_ms: 80, loss_pct: null, jitter_ms: 20, codec: '', seconds: 0 })
  })

  it('sem relatório: amostra vazia', () => {
    expect(callSample(report({}), null).sample).toMatchObject({ transport: '', rtt_ms: null, loss_pct: null })
  })

  // Regressão: a perda era a do último RTCP (um pico isolado de 1 s virava a perda do minuto).
  it('perda na subida: a média do intervalo, não o último instante', () => {
    const at = (t: number, sent: number, lost: number): Stats => ({
      o: { type: 'outbound-rtp', kind: 'audio', packetsSent: sent, timestamp: t },
      r: { type: 'remote-inbound-rtp', kind: 'audio', localId: 'o', packetsLost: lost, fractionLost: 0.9, timestamp: t }
    })
    expect(between(at(5000, 1000, 0), at(65_000, 4000, 30))).toMatchObject({ loss_pct: 1 })
  })

  it('microfone mudo no intervalo: sem pacotes, sem perda a medir', () => {
    const at = (t: number): Stats => ({
      o: { type: 'outbound-rtp', kind: 'audio', packetsSent: 1000, timestamp: t },
      r: { type: 'remote-inbound-rtp', kind: 'audio', localId: 'o', packetsLost: 5, timestamp: 1000 }
    })
    expect(between(at(5000), at(65_000)).loss_pct).toBeNull()
  })

  // Regressão: 5 677 leituras de voz do Android foram gravadas com 0 s e 190 com o teto de 600 s.
  it('o intervalo é o da leitura, mesmo com o RTCP parado (mudo)', () => {
    const at = (t: number): Stats => ({
      o: { type: 'outbound-rtp', kind: 'audio', packetsSent: 1000, timestamp: t },
      r: { type: 'remote-inbound-rtp', kind: 'audio', localId: 'o', timestamp: 1000 }
    })
    expect(between(at(5000), at(65_000)).seconds).toBe(60)
  })

  it('o que eu ouço: áudio sintetizado (sem o silêncio), somando as vozes; o vídeo não entra', () => {
    const at = (t: number, a: Record<string, number>, b: Record<string, number>): Stats => ({
      a: voice(t, a, 'a'),
      b: voice(t, b, 'b'),
      v: { id: 'v', type: 'inbound-rtp', kind: 'video', concealedSamples: 999, packetsLost: 999 }
    })
    const first = at(5000, { concealedSamples: 1000, silentConcealedSamples: 0, totalSamplesReceived: 48_000 }, { totalSamplesReceived: 0 })
    expect(callSample(report(first), null).sample).toMatchObject({ concealed_pct: null, recv_loss_pct: null })
    const second = at(65_000, { concealedSamples: 30_000, silentConcealedSamples: 1000, totalSamplesReceived: 1_008_000 }, { totalSamplesReceived: 960_000 })
    expect(between(first, second)).toMatchObject({ seconds: 60, concealed_pct: 1.46 })
  })

  // Regressão: a perda na subida de uma pessoa aparecia como rede ruim de todos os ouvintes.
  it('perda até mim: a menor entre as vozes com tráfego', () => {
    const at = (t: number, k: number): Stats => ({
      ruim: voice(t, { packetsLost: 300 * k, packetsReceived: 700 * k }, 'ruim'),
      boa: voice(t, { packetsLost: 0, packetsReceived: 1000 * k }, 'boa'),
      muda: voice(t, { packetsLost: 5 * k, packetsReceived: 5 * k }, 'muda')
    })
    expect(between(at(5000, 1), at(65_000, 2)).recv_loss_pct).toBe(0)
  })

  it('todas perdem: é a minha rede', () => {
    const at = (t: number, k: number): Stats => ({
      a: voice(t, { packetsLost: 100 * k, packetsReceived: 900 * k }, 'a'),
      b: voice(t, { packetsLost: 200 * k, packetsReceived: 800 * k }, 'b')
    })
    expect(between(at(5000, 1), at(65_000, 2)).recv_loss_pct).toBe(10)
  })

  it('voz que entra no meio do intervalo não infla nem zera a conta', () => {
    const a = (t: number, samples: number) => voice(t, { totalSamplesReceived: samples }, 'a')
    const late = voice(65_000, { concealedSamples: 500_000, totalSamplesReceived: 500_000 }, 'b')
    expect(between({ a: a(5000, 1000) }, { a: a(65_000, 100_000), b: late }).concealed_pct).toBe(0)
  })
})
