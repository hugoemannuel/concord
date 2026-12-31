import { num, type Stat, type StatsReport } from './statsFormat'
import { countersOf, deltas, lossPct, ms, n0, NO_KEYS, rttMs, transportOf, type SampleCounters, type SampleResult, type VoiceCounters } from './telemetrySample'
import { emptySample } from './telemetryTypes'

// Telemetria da voz das calls (cópia do desktop, observability/lib/telemetryCall, com a emenda de 2026-11-25 da ADR
// 0032): o que o servidor diz que recebe de mim (perda média do intervalo, jitter), o RTT, o par ICE e o que eu
// ouço, voz a voz. Processamento do microfone, saída de áudio e câmera (ADR 0074) ficam vazios: o app não tem o
// primeiro, o WebRTC do Android não traz o segundo e a câmera não é lida. Puro.

function remoteInbound(report: StatsReport): Stat | undefined {
  let found: Stat | undefined
  report.forEach((stat) => {
    // O da câmera e o da tela também podem vir no relatório: só o do microfone.
    if (stat.type === 'remote-inbound-rtp' && stat.kind === 'audio') found ??= stat
  })
  return found
}

/** A hora da leitura: o maior timestamp (o do remote-inbound-rtp é o do último RTCP, que para com o microfone mudo). */
function readAt(report: StatsReport): number {
  let latest = 0
  report.forEach((stat) => {
    latest = Math.max(latest, n0(stat.timestamp))
  })
  return latest
}

/** Perdidos e recebidos na minha subida; sem packetsReceived no relatório, recebidos = mandados − perdidos. */
function uplink(report: StatsReport, remote: Stat | undefined): Pick<SampleCounters, 'lost' | 'received'> {
  const lost = n0(remote?.packetsLost)
  const received = num(remote?.packetsReceived)
  if (received !== null) return { lost, received }
  const local = typeof remote?.localId === 'string' ? (report.get(remote.localId) as Stat | undefined) : undefined
  return { lost, received: Math.max(0, n0(local?.packetsSent) - lost) }
}

/** Voz com menos pacotes que isso no intervalo (calada, mudo) não entra na perda. */
const MIN_VOICE_PACKETS = 100

/** O que eu ouço: cada voz recebida pelo id da faixa (o vídeo não entra). */
function heard(report: StatsReport): Record<string, VoiceCounters> {
  const voices: Record<string, VoiceCounters> = {}
  report.forEach((stat) => {
    if (stat.type !== 'inbound-rtp' || stat.kind !== 'audio') return
    voices[String(stat.id)] = {
      concealed: n0(stat.concealedSamples) - n0(stat.silentConcealedSamples),
      samples: n0(stat.totalSamplesReceived),
      lost: n0(stat.packetsLost),
      received: n0(stat.packetsReceived)
    }
  })
  return voices
}

/** A diferença de cada voz presente nas duas leituras: a que entrou ou saiu no intervalo não zera nem infla a conta. */
function voiceDeltas(now: SampleCounters, prev: SampleCounters | null): VoiceCounters[] {
  const before = prev?.voices ?? {}
  return Object.entries(now.voices ?? {}).flatMap(([id, v]) => {
    const p = before[id]
    if (!p) return []
    const diff = (key: keyof VoiceCounters): number => Math.max(0, v[key] - p[key])
    return [{ concealed: diff('concealed'), samples: diff('samples'), lost: diff('lost'), received: diff('received') }]
  })
}

/** % das amostras recebidas no intervalo que foram sintetizadas (voz robotizada/cortes). */
function concealedPct(voices: VoiceCounters[]): number | null {
  const concealed = voices.reduce((sum, v) => sum + v.concealed, 0)
  const samples = voices.reduce((sum, v) => sum + v.samples, 0)
  return samples > 0 ? Math.round((concealed * 10000) / samples) / 100 : null
}

/**
 * Perda até mim: a menor entre as vozes com tráfego. A perda na subida de quem fala chega a todos os ouvintes; só
 * quando todas as vozes perdem é a minha rede.
 */
function heardLossPct(voices: VoiceCounters[]): number | null {
  const losses = voices.filter((v) => v.lost + v.received >= MIN_VOICE_PACKETS).map((v) => lossPct(v) ?? 0)
  return losses.length > 0 ? Math.min(...losses) : null
}

/** A voz da call. */
export function callSample(report: StatsReport, last: SampleCounters | null): SampleResult {
  // Leitura anterior vazia (sem relatório): esta é a base, não um intervalo.
  const prev = last && last.timestamp > 0 ? last : null
  const remote = remoteInbound(report)
  const counters: SampleCounters = { ...countersOf({}, NO_KEYS), ...uplink(report, remote), voices: heard(report), timestamp: readAt(report) }
  const d = deltas(counters, prev)
  const voices = voiceDeltas(counters, prev)
  return {
    counters,
    component: '',
    sample: {
      ...emptySample(),
      seconds: d.timestamp / 1000,
      transport: transportOf(report),
      rtt_ms: rttMs(report),
      loss_pct: prev ? lossPct(d) : null,
      jitter_ms: ms(remote?.jitter),
      concealed_pct: concealedPct(voices),
      recv_loss_pct: heardLossPct(voices)
    }
  }
}
