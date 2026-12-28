import { codecSubtype, num, onHardware, text, videoRtp, type Stat, type StatsReport } from '../../observability/lib/statsFormat'
import type { ScreenStatsInput } from './callStatsSource'

// O painel "Estatísticas da transmissão" (cópia adaptada do desktop, call/lib/screenStats): as linhas que ajudam a
// entender uma imagem ruim, da minha transmissão ou da que estou assistindo. Puro.

export interface StatRow {
  label: string
  value: string
}

/** O que a próxima leitura precisa para calcular o que passou no intervalo. */
export interface LiveSample {
  timestamp: number
  bytes: number
  received: number
  lost: number
}

export interface LiveStatsView {
  rows: StatRow[]
  /** Aviso no topo (pausada, sem dados) ou null. */
  status: string | null
}

const NONE = '—'
const decimal = (value: number): string => (Math.round(value * 10) / 10).toString().replace('.', ',')
const count = (value: unknown): string => String(num(value) ?? NONE)
const n0 = (value: unknown): number => num(value) ?? 0

function bitrate(now: LiveSample, before: LiveSample | null): string {
  const seconds = before ? (now.timestamp - before.timestamp) / 1000 : 0
  if (!before || seconds <= 0) return NONE
  const mbps = ((now.bytes - before.bytes) * 8) / seconds / 1_000_000
  return mbps < 0.05 ? '< 0,1 Mbps' : `${decimal(mbps)} Mbps`
}

function resolution(stat: Stat): string {
  const width = num(stat.frameWidth)
  const height = num(stat.frameHeight)
  return width && height ? `${width}×${height}` : NONE
}

function fps(stat: Stat): string {
  if (stat.active === false) return '0'
  const value = num(stat.framesPerSecond)
  return value === null ? NONE : String(Math.round(value))
}

const NAMES: Record<string, string> = { H264: 'H.264', H265: 'H.265' }

/** "H.264 · Hardware": o codec e onde este aparelho faz a conta (quando ele diz). */
function codec(report: StatsReport, stat: Stat, component: unknown, efficient: unknown): string {
  const name = codecSubtype(report, stat)
  if (!name) return NONE
  const hardware = onHardware(text(component) ?? '', efficient)
  const where = hardware === null ? '' : hardware ? ' · Hardware' : ' · Software'
  return `${NAMES[name] ?? name}${where}`
}

const LIMITATION: Record<string, string> = { none: 'Nenhuma', cpu: 'CPU', bandwidth: 'Banda', other: 'Outra' }

function sending(input: ScreenStatsInput, stat: Stat, rate: string): StatRow[] {
  return [
    { label: 'Quadros', value: `${fps(stat)} fps` },
    { label: 'Resolução', value: resolution(stat) },
    { label: 'Taxa', value: rate },
    { label: 'Codec', value: codec(input.report, stat, stat.encoderImplementation, stat.powerEfficientEncoder) },
    { label: 'Limitação', value: LIMITATION[text(stat.qualityLimitationReason) ?? ''] ?? NONE }
  ]
}

function loss(now: LiveSample, before: LiveSample | null): string {
  const lost = now.lost - (before?.lost ?? 0)
  const total = lost + now.received - (before?.received ?? 0)
  return total > 0 ? `${decimal((Math.max(0, lost) * 100) / total)}%` : NONE
}

function freezes(stat: Stat): string {
  const times = num(stat.freezeCount)
  return times ? `${times} (${decimal(n0(stat.totalFreezesDuration))} s)` : count(times)
}

function receiving(input: ScreenStatsInput, stat: Stat, rate: string, lost: string): StatRow[] {
  const jitter = num(stat.jitter)
  return [
    { label: 'Quadros', value: `${fps(stat)} fps` },
    { label: 'Resolução', value: resolution(stat) },
    { label: 'Taxa', value: rate },
    { label: 'Codec', value: codec(input.report, stat, stat.decoderImplementation, stat.powerEfficientDecoder) },
    { label: 'Perda', value: lost },
    { label: 'Jitter', value: jitter === null ? NONE : `${Math.round(jitter * 1000)} ms` },
    { label: 'Descartados', value: count(stat.framesDropped) },
    { label: 'Congelamentos', value: freezes(stat) }
  ]
}

function statusOf(local: boolean, streamState: string, stat: Stat | null): string | null {
  if (!local && streamState === 'paused') return 'Pausada pela sua conexão'
  if (!stat) return 'Ainda sem dados'
  return stat.active === false ? 'Envio pausado: ninguém está vendo a live agora' : null
}

/** As linhas do painel e a leitura que a próxima chamada recebe como `before`. */
export function liveStatsView(local: boolean, input: ScreenStatsInput | null, before: LiveSample | null): { view: LiveStatsView; sample: LiveSample | null } {
  if (!input) return { view: { rows: [], status: 'Transmissão indisponível' }, sample: null }
  const bytesKey = local ? 'bytesSent' : 'bytesReceived'
  const stat = videoRtp(input.report, local ? 'outbound-rtp' : 'inbound-rtp', bytesKey)
  const status = statusOf(local, input.streamState, stat)
  if (!stat) return { view: { rows: [], status }, sample: null }
  const sample = { timestamp: n0(stat.timestamp), bytes: n0(stat[bytesKey]), received: n0(stat.packetsReceived), lost: n0(stat.packetsLost) }
  const rate = bitrate(sample, before)
  return { view: { rows: local ? sending(input, stat, rate) : receiving(input, stat, rate, loss(sample, before)), status }, sample }
}
