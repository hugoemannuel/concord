import type { ScreenStatsInput, StatsReport } from '../../call/lib/callStatsSource'
import { callSample } from './telemetryCall'
import type { StrayEvents } from './callEventLog'
import { sampleEvents } from './telemetryEvents'
import { createOutbox, isPermanentFailure, toWire, type Draft, type TimedEvent } from './telemetryOutbox'
import { shareSample, watchSample, type SampleCounters, type SampleResult } from './telemetrySample'
import { emptySample, type ClientContext, type SessionKind, type TelemetryReport, type TelemetrySample } from './telemetryTypes'

// Telemetria das lives e calls no Android (cópia adaptada do desktop, observability/lib/telemetryReporter;
// docs/adr/0029, 0032 e 0070): a cada leitura (20 s), uma sessão por coisa ativa — a call, a minha tela e a
// transmissão que assisto — e um pedido só com todas. A voz sai a cada 3 leituras (1 min), com a conexão e os
// sinais do celular. Sessão que some manda o fim. O que não foi por falha no envio e tem evento ou fim volta no
// ciclo seguinte (telemetryOutbox); as amostras, não.

export const TELEMETRY_INTERVAL_MS = 20_000
/** A voz é lida a cada CALL_EVERY leituras. */
const CALL_EVERY = 3
/** Sessões por pedido (o backend aceita até 8). */
const PER_REQUEST = 8

export interface CallSnapshot {
  /** null = fora de call. */
  callId: string | null
  sharing: boolean
  /** userIds das transmissões que estou assistindo. */
  watching: string[]
}

/** O que vai junto da amostra da voz: tempo para entrar e eventos (conexão e celular). */
export interface CallExtras {
  connectMs: number | null
  /** Com a hora em que cada um aconteceu. */
  events: TimedEvent[]
}

export interface ReporterDeps {
  snapshot(): CallSnapshot
  readScreen(userId: string, local: boolean): Promise<ScreenStatsInput | null>
  readCall(): Promise<StatsReport | null>
  context(): Promise<ClientContext>
  send(reports: TelemetryReport[]): Promise<void>
  newId(): string
  /** Dessa chamada, desde a última vez; leva e limpa. */
  callExtras(callId: string): Promise<CallExtras>
  /** As falhas e quedas de chamadas que não têm sessão; leva e limpa. */
  strayEvents(current: string | null): StrayEvents[]
  /** Relógio (ms); o padrão é Date.now. */
  now?(): number
}

interface Wanted {
  key: string
  kind: SessionKind
  callId: string
  /** Dono da live (vai ao backend como streamer_id). */
  streamerId: string
  /** Quem publica no LiveKit: a pessoa ou o helper nativo (`<id>:screen`, ADR 0031). */
  identity: string
}

/** A live do helper nativo sai como `<userId>:screen`; o backend quer o dono. */
const ownerOf = (identity: string): string => identity.replace(/:screen$/, '')

interface Session extends Wanted {
  id: string
  counters: SampleCounters | null
  last: TelemetrySample | null
  ticks: number
}

function wantedSessions(snap: CallSnapshot): Wanted[] {
  const callId = snap.callId
  if (!callId) return []
  const one = (kind: SessionKind, identity = ''): Wanted => ({ key: `${callId}|${kind}|${identity}`, kind, callId, streamerId: ownerOf(identity), identity })
  return [one('call'), ...(snap.sharing ? [one('transmite')] : []), ...snap.watching.map((userId) => one('assiste', userId))]
}

type Content = Pick<Draft, 'sample' | 'events' | 'ended'>

function draftAt(s: Pick<Session, 'id' | 'kind' | 'callId' | 'streamerId'>, content: Content, at: number): Draft {
  return { session_id: s.id, kind: s.kind, call_id: s.callId, streamer_id: s.streamerId, ...content, at }
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export function createTelemetryReporter(deps: ReporterDeps): { tick: () => Promise<void> } {
  const sessions = new Map<string, Session>()
  const outbox = createOutbox()
  const now = (): number => deps.now?.() ?? Date.now()
  const draft = (s: Parameters<typeof draftAt>[0], sample: TelemetrySample | null, events: TimedEvent[], ended: boolean): Draft =>
    draftAt(s, { sample, events, ended }, now())
  let running: Promise<void> | null = null
  let again = false

  async function read(s: Session): Promise<SampleResult | null> {
    if (s.kind === 'call') {
      if (s.ticks % CALL_EVERY !== 0) return null
      return callSample((await deps.readCall()) ?? new Map(), s.counters)
    }
    const input = await deps.readScreen(s.identity, s.kind === 'transmite')
    if (!input) return null
    return s.kind === 'assiste' ? watchSample(input, s.counters) : shareSample(input, s.counters)
  }

  async function sampleOf(s: Session): Promise<Draft | null> {
    const result = await read(s)
    s.ticks++
    if (!result) return null
    const extra = s.kind === 'call' ? await deps.callExtras(s.callId) : { connectMs: null, events: [] }
    const sample = { ...result.sample, connect_ms: extra.connectMs ?? result.sample.connect_ms }
    const events = [...extra.events, ...sampleEvents(s.kind, s.last, sample, result.component)]
    // Sem relatório (a voz ainda entrando, ou sozinho e mudo) não vira base: a próxima leitura é a primeira.
    if (result.counters.timestamp > 0) s.counters = result.counters
    s.last = sample
    return draft(s, sample, events, false)
  }

  async function endGone(wanted: Wanted[]): Promise<Draft[]> {
    const keys = new Set(wanted.map((w) => w.key))
    const ended: Draft[] = []
    for (const [key, s] of sessions) {
      if (keys.has(key)) continue
      ended.push(s.kind === 'call' ? endCall(s, await deps.callExtras(s.callId)) : draft(s, null, [], true))
      sessions.delete(key)
    }
    return ended
  }

  /** O fim da voz leva os eventos e o tempo para entrar que sobrou (call curta ou entrada lenta). */
  function endCall(s: Session, extra: CallExtras): Draft {
    const sample = extra.connectMs === null ? null : { ...emptySample(), connect_ms: extra.connectMs }
    return draft(s, sample, extra.events, true)
  }

  /** Chamadas sem sessão (a entrada falhou, ou acabou antes da primeira leitura): uma sessão de voz só com a falha. */
  function strays(current: string | null): Draft[] {
    return deps.strayEvents(current).map(({ callId, events }) => draft({ id: deps.newId(), kind: 'call', callId, streamerId: '' }, null, events, true))
  }

  async function collect(): Promise<Draft[]> {
    const snap = deps.snapshot()
    const wanted = wantedSessions(snap)
    const drafts = await endGone(wanted)
    for (const w of wanted) {
      let s = sessions.get(w.key)
      if (!s) {
        s = { ...w, id: deps.newId(), counters: null, last: null, ticks: 0 }
        sessions.set(w.key, s)
      }
      const d = await sampleOf(s)
      if (d) drafts.push(d)
    }
    return [...drafts, ...strays(snap.callId)]
  }

  /** Um pedido: false = vale tentar de novo; recusa definitiva (4xx) descarta. */
  async function sendBatch(batch: Draft[], context: ClientContext): Promise<boolean> {
    try {
      await deps.send(batch.map((d) => toWire(d, context, now())))
      return true
    } catch (err) {
      return isPermanentFailure(err)
    }
  }

  /** O que ficou da vez anterior vai primeiro, no máximo um pedido a mais por ciclo (o servidor aceita 6 por minuto). */
  async function send(drafts: Draft[]): Promise<void> {
    const batches = chunks([...outbox.take(now(), PER_REQUEST), ...drafts], PER_REQUEST)
    if (batches.length === 0) return
    const context = await deps.context()
    for (const [i, batch] of batches.entries()) {
      if (!(await sendBatch(batch, context))) return outbox.keep(batches.slice(i).flat())
    }
  }

  async function run(): Promise<void> {
    do {
      again = false
      // Telemetria nunca atrapalha a call: a próxima leitura tenta de novo.
      await collect().then(send).catch(() => {})
    } while (again)
    running = null
  }

  return {
    /** Leitura pedida durante outra: roda logo depois dela (a última, ao sair da call, não se perde). */
    tick() {
      if (running) {
        again = true
        return running
      }
      running = run()
      return running
    }
  }
}
