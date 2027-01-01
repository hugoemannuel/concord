import { ConnectionState, Track } from 'livekit-client'
import { liveAnnounced, onLivesAnnounced } from './announcedLives'
import { receivesHevc, setHevcDropped } from './hevcReceive'
import { watchSmallLives } from './liveLayer'
import { RemoteSubscriptions, type RemoteParticipantLike } from './remoteSubscriptions'
import { recoveryStep, type DecodeFailure, type ReserveState } from './screenDecodeRecovery'
import { HeldScreens } from './screenHeld'
import { reportHevcDecodeFailure, type HevcFailure } from './screenHevcFailure'
import { mediaOwner } from './screenIdentity'
import { ScreenReceiveWatch, type ReceiveParticipantLike } from './screenReceiveWatch'
import { watchVideoPause } from './screenVideoPause'
import { pruneWatched } from './screenWatch'

// O que eu baixo da sala: quais lives, em que camada, pausadas ou não, e se o
// meu decodificador dá conta delas (ADR 0073). Quando ele para de abrir o H.265,
// a imagem volta sozinha (ADR 0139): primeiro uma assinatura nova, que cria outro
// decodificador; se não adianta, uma conexão nova sem o H.265, e o servidor manda a
// reserva. Se agora não dá para refazer a conexão, espera poder. O CallMedia delega para cá.

/** O pedaço da Room do livekit-client que a recepção usa. */
export interface ReceptionRoom {
  readonly state: ConnectionState
  remoteParticipants: ReadonlyMap<string, RemoteParticipantLike & ReceiveParticipantLike>
  localParticipant: { getTrackPublication(source: Track.Source): unknown }
  simulateScenario(scenario: 'full-reconnect'): Promise<void>
}

/** O servidor não confirmou que tirou a faixa: assina de novo mesmo assim. */
export const RENEW_TIMEOUT_MS = 3000
/** Quanto o quadro da live espera a imagem nova, em cada caminho. */
const HOLD_RENEW_MS = 6000
const HOLD_RECONNECT_MS = 12_000
/** E quanto espera a janela nova, quando a pessoa troca a que transmite (ADR 0150). */
export const SWITCH_HOLD_MS = 12_000

export class ScreenReception {
  /** O que baixar de cada pessoa (tela só de quem assisto; vídeo pausado fora de vista). */
  private readonly subscriptions = new RemoteSubscriptions()
  private readonly watch: ScreenReceiveWatch
  private readonly held: HeldScreens
  private readonly stopPauseWatch: () => void
  private readonly stopSizeWatch: () => void
  private readonly stopAnnounced: () => void
  /** O meu helper nativo na sala. */
  private ownScreen: string | null = null
  private watched: string[] = []
  /** Conexão nova pedida: até ela voltar, nenhuma live é mexida (todas são assinadas de novo). */
  private switching = false
  /** De quem é a live parada enquanto a minha segura a conexão (vai uma vez para a telemetria). */
  private waiting = new Set<string>()

  /** `refresh`: a imagem nova não veio a tempo; quem chama emite a mídia de novo. */
  constructor(
    private readonly room: ReceptionRoom,
    refresh: () => void
  ) {
    this.held = new HeldScreens(refresh)
    this.watch = new ScreenReceiveWatch({
      // A prévia da minha live nativa não conta (é o meu próprio envio).
      participants: () =>
        [...room.remoteParticipants.values()].filter((p) => p.identity !== this.ownScreen),
      onOverload: (identity, low) => {
        this.subscriptions.setDecodeLimited(identity, low)
        this.apply()
      },
      onHevcFailed: (identity, failure) => this.recover(identity, failure)
    })
    this.watch.start()
    this.stopPauseWatch = watchVideoPause((pause) => {
      if (this.subscriptions.setPause(pause)) this.apply()
    })
    this.stopSizeWatch = watchSmallLives((userIds) => {
      this.subscriptions.setSmall(userIds)
      this.apply()
    })
    // A live que eu segurava acabou mesmo: sai da tela já.
    this.stopAnnounced = onLivesAnnounced(() => {
      if (!this.held.users().every(liveAnnounced)) refresh()
    })
  }

  /** Reaplica o que baixar a quem está na sala agora. */
  apply(): void {
    this.subscriptions.apply(this.room.remoteParticipants.values())
  }

  /** A sala voltou (RoomEvent.Reconnected): assina de novo o que eu assistia. */
  reconnected(): void {
    this.switching = false
    this.apply()
  }

  /** Passa a baixar a tela (e o som dela) só dessas pessoas. */
  setWatched(userIds: string[]): void {
    for (const userId of userIds) if (!this.watched.includes(userId)) this.startWatching(userId)
    this.watched = userIds
    this.held.keepOnly(userIds)
    this.subscriptions.setWatched(userIds)
    this.apply()
  }

  /** `preview`: a minha prévia vem do servidor (ver RemoteSubscriptions.setOwnScreen). */
  setOwnScreen(identity: string | null, preview?: boolean): void {
    this.ownScreen = identity
    this.subscriptions.setOwnScreen(identity, preview)
    this.apply()
  }

  /**
   * Quem parou de transmitir sai dos assistidos. Quem sumiu da sala mas segue ao vivo na
   * chamada está trocando de janela: fica, à espera da nova (ADR 0150).
   */
  prune(availableScreens: string[], streams: Record<string, MediaStream>): void {
    this.held.holdMissing(streams, this.watched.filter(liveAnnounced), SWITCH_HOLD_MS)
    this.held.keepOnly([...availableScreens, ...this.watched.filter(liveAnnounced)])
    const alive = [...availableScreens, ...this.held.users()]
    this.watched = pruneWatched(this.watched, alive)
    this.subscriptions.prune(alive)
  }

  /**
   * As lives da sala e quem transmite; a que está sendo refeita segue nas duas, mesmo
   * com a sala vazia no meio de uma conexão nova.
   */
  keepScreens(
    streams: Record<string, MediaStream>,
    available: string[]
  ): { screenStreams: Record<string, MediaStream>; availableScreens: string[] } {
    const screenStreams = this.held.fill(streams)
    return { screenStreams, availableScreens: [...new Set([...available, ...this.held.users()])] }
  }

  /** Uma faixa dessa identidade saiu (RoomEvent.TrackUnsubscribed). */
  unsubscribed(identity: string): void {
    // O SDK avisa antes de soltar a faixa antiga: assina depois que ele terminar.
    queueMicrotask(() => this.renewed(identity))
  }

  stop(): void {
    this.watch.stop()
    this.stopPauseWatch()
    this.stopSizeWatch()
    this.stopAnnounced()
    this.held.keepOnly([])
  }

  /** Um clique: a live recomeça do zero, com todas as tentativas. */
  private startWatching(userId: string): void {
    this.watch.retry(userId)
    this.waiting.delete(userId)
  }

  /** false = agora não dá: a falha volta na próxima leitura, sem gastar tentativa. */
  private recover(identity: string, failure: DecodeFailure): boolean {
    if (this.switching || this.room.state !== ConnectionState.Connected) return false
    const step = recoveryStep(failure, this.reserve())
    if (step === 'esperar') return this.wait(identity, failure)
    this.report(identity, failure, step === 'reserva' ? 'passou para a reserva' : 'reassinou')
    if (step === 'reserva') this.reconnectWithoutHevc()
    else this.renew(identity)
    return true
  }

  /**
   * A conexão nova não pode derrubar a minha própria live pelo Chromium; e uma vez
   * basta, porque ela já volta sem o H.265.
   */
  private reserve(): ReserveState {
    if (!receivesHevc()) return 'usada'
    const mine = this.room.localParticipant.getTrackPublication(Track.Source.ScreenShare)
    return mine ? 'bloqueada' : 'livre'
  }

  private wait(identity: string, failure: DecodeFailure): false {
    const owner = mediaOwner(identity)
    if (receivesHevc() && !this.waiting.has(owner)) {
      this.waiting.add(owner)
      this.report(identity, failure, 'espera a própria live')
    }
    return false
  }

  private report(identity: string, failure: DecodeFailure, action: HevcFailure['action']): void {
    reportHevcDecodeFailure(mediaOwner(identity), { ...failure, action })
  }

  /** O servidor escolhe o codec pelo que a conexão anunciou: só uma nova muda isso. */
  private reconnectWithoutHevc(): void {
    setHevcDropped(true)
    this.switching = true
    for (const userId of this.watched) this.held.hold(userId, HOLD_RECONNECT_MS)
    // Falhou: o SDK segue o caminho dele de queda (Reconnecting, Disconnected).
    void this.room.simulateScenario('full-reconnect').catch(() => {
      this.switching = false
    })
  }

  private renew(identity: string): void {
    this.held.hold(mediaOwner(identity), HOLD_RENEW_MS)
    this.subscriptions.setRenewing(identity, true)
    this.apply()
    setTimeout(() => this.renewed(identity), RENEW_TIMEOUT_MS)
  }

  private renewed(identity: string): void {
    if (this.subscriptions.setRenewing(identity, false)) this.apply()
  }
}
