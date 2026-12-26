import { decodeOverloadTick, initialDecodeOverload, type DecodeOverloadState } from './screenDecodeOverload'
import {
  attempted,
  decodeRecoveryTick,
  initialDecodeRecovery,
  newSubscription,
  type DecodeFailure,
  type DecodeRecoveryState
} from './screenDecodeRecovery'
import { mediaOwner } from './screenIdentity'
import { receiveCounters, receiveRates, type ReceiveCounters, type ReceiveRates } from './screenReceiveRates'

// Vigia a recepção das lives que estou assistindo (a cada 2 s, só as
// assinadas e com vídeo ligado) e passa cada leitura aos dois detectores do
// decodificador: o H.265 que chega e não abre (o screenReception tenta de novo)
// e o decodificador que não dá conta da camada de cima (pede a de baixo, se a
// live tiver). Ver docs/adr/0073 e 0139.

export const RECEIVE_TICK_MS = 2000

export interface ReceivePublicationLike {
  source: string
  kind: string
  readonly isDesired: boolean
  readonly isEnabled: boolean
  trackInfo?: { layers?: unknown[] }
  track?: { getRTCStatsReport(): Promise<RTCStatsReport | undefined> }
}

export interface ReceiveParticipantLike {
  identity: string
  trackPublications: Map<string, ReceivePublicationLike>
}

export interface ReceiveWatchDeps {
  participants(): Iterable<ReceiveParticipantLike>
  /** A live dessa identidade passa para a camada de baixo (true) ou volta (false). */
  onOverload(identity: string, low: boolean): void
  /** O H.265 da live dessa identidade chega e não abre. false = nada feito: avisa de novo na próxima leitura. */
  onHevcFailed(identity: string, failure: DecodeFailure): boolean
}

interface Watched {
  counters: ReceiveCounters | null
  overload: DecodeOverloadState
}

function screenOf(participant: ReceiveParticipantLike): ReceivePublicationLike | null {
  for (const publication of participant.trackPublications.values()) {
    if (publication.source === 'screen_share' && publication.kind === 'video' && publication.isDesired)
      return publication
  }
  return null
}

/** A live tem uma camada menor para pedir (H.264 com a camada extra de 720p). */
const hasLowerLayer = (publication: ReceivePublicationLike): boolean =>
  (publication.trackInfo?.layers?.length ?? 0) > 1

export class ScreenReceiveWatch {
  private timer: ReturnType<typeof setInterval> | null = null
  private busy = false
  private watched = new Map<string, Watched>()
  /** Sobrevive à assinatura refeita: é o que limita as tentativas na chamada. */
  private recovery = new Map<string, DecodeRecoveryState>()
  /** A placa já abriu H.265 nesta chamada: se parar depois, foi o driver que reiniciou. */
  private cardWorks = false

  constructor(private readonly deps: ReceiveWatchDeps) {}

  start(): void {
    this.timer ??= setInterval(() => void this.tick(), RECEIVE_TICK_MS)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.watched.clear()
  }

  /** A pessoa clicou em assistir a live dessa pessoa (de novo): as tentativas voltam. */
  retry(userId: string): void {
    for (const [identity, state] of this.recovery)
      if (mediaOwner(identity) === userId)
        this.recovery.set(identity, { ...newSubscription(state), attempts: 0 })
  }

  private async tick(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      await this.readAll()
    } catch {
      /* Leitura falhou: a próxima tenta de novo. */
    } finally {
      this.busy = false
    }
  }

  private async readAll(): Promise<void> {
    const seen = new Set<string>()
    for (const participant of [...this.deps.participants()]) {
      const publication = screenOf(participant)
      if (!publication) continue
      seen.add(participant.identity)
      await this.readOne(participant.identity, publication)
    }
    this.forget(seen)
  }

  private async readOne(identity: string, publication: ReceivePublicationLike): Promise<void> {
    const watched = this.entry(identity)
    const report = publication.isEnabled ? await publication.track?.getRTCStatsReport() : undefined
    const counters = report && this.timer ? receiveCounters(report) : null
    // Pausada (fora de vista) ou sem leitura: o próximo intervalo recomeça do zero.
    const rates = counters ? receiveRates(watched.counters, counters) : null
    watched.counters = counters
    if (!counters) return
    this.checkHevc(identity, rates)
    this.checkOverload(identity, publication, watched, rates)
  }

  private entry(identity: string): Watched {
    let watched = this.watched.get(identity)
    if (!watched) {
      watched = { counters: null, overload: initialDecodeOverload() }
      this.watched.set(identity, watched)
    }
    return watched
  }

  private checkHevc(identity: string, rates: ReceiveRates | null): void {
    const before = this.recovery.get(identity) ?? initialDecodeRecovery()
    const { state, failure } = decodeRecoveryTick(before, rates)
    this.cardWorks ||= state.opened
    const acted =
      failure !== null &&
      this.deps.onHevcFailed(identity, {
        ...failure,
        cardFails: failure.cardFails && !this.cardWorks
      })
    this.recovery.set(identity, acted ? attempted(state) : state)
  }

  private checkOverload(
    identity: string,
    publication: ReceivePublicationLike,
    watched: Watched,
    rates: ReceiveRates | null
  ): void {
    const before = watched.overload.low
    if (!before && !hasLowerLayer(publication)) return
    watched.overload = decodeOverloadTick(watched.overload, rates, Date.now())
    if (watched.overload.low !== before) this.deps.onOverload(identity, watched.overload.low)
  }

  /** Parou de assistir: esquece, e quem estava na camada de baixo volta à de cima. */
  private forget(seen: Set<string>): void {
    for (const [identity, watched] of this.watched) {
      if (seen.has(identity)) continue
      this.watched.delete(identity)
      this.recovery.set(identity, newSubscription(this.recovery.get(identity) ?? initialDecodeRecovery()))
      if (watched.overload.low) this.deps.onOverload(identity, false)
    }
  }
}
