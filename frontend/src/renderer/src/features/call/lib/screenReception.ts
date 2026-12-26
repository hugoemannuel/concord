import { ConnectionState, Track } from 'livekit-client'
import { receivesHevc, setHevcDropped } from './hevcReceive'
import { RemoteSubscriptions, type RemoteParticipantLike } from './remoteSubscriptions'
import type { DecodeFailure } from './screenDecodeRecovery'
import { HeldScreens } from './screenHeld'
import { reportHevcDecodeFailure } from './screenHevcFailure'
import { mediaOwner } from './screenIdentity'
import { ScreenReceiveWatch, type ReceiveParticipantLike } from './screenReceiveWatch'
import { watchVideoPause } from './screenVideoPause'

// O que eu baixo da sala: quais lives, em que camada, pausadas ou não, e se o
// meu decodificador dá conta delas (ADR 0073). Quando ele para de abrir o H.265,
// a imagem volta sozinha (ADR 0139): primeiro uma assinatura nova, que cria outro
// decodificador; se não adianta, uma conexão nova sem o H.265, e o servidor manda a
// reserva. O CallMedia delega para cá.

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

export class ScreenReception {
  /** O que baixar de cada pessoa (tela só de quem assisto; vídeo pausado fora de vista). */
  private readonly subscriptions = new RemoteSubscriptions()
  private readonly watch: ScreenReceiveWatch
  private readonly held: HeldScreens
  private readonly stopPauseWatch: () => void
  /** O meu helper nativo na sala. */
  private ownScreen: string | null = null
  private watched: string[] = []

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
  }

  /** Reaplica o que baixar a quem está na sala agora. */
  apply(): void {
    this.subscriptions.apply(this.room.remoteParticipants.values())
  }

  /** Passa a baixar a tela (e o som dela) só dessas pessoas. */
  setWatched(userIds: string[]): void {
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

  /** Quem parou de transmitir sai dos assistidos. */
  prune(availableScreens: string[]): void {
    this.held.keepOnly(availableScreens)
    this.subscriptions.prune(availableScreens)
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
    this.held.keepOnly([])
  }

  private recover(identity: string, failure: DecodeFailure): void {
    const reconnect = !failure.renewable && this.canReconnect()
    const action = reconnect ? 'passou para a reserva' : 'reassinou'
    reportHevcDecodeFailure(mediaOwner(identity), { ...failure, action })
    if (reconnect) this.reconnectWithoutHevc()
    else this.renew(identity)
  }

  /**
   * A conexão nova não pode derrubar a minha própria live pelo Chromium; e uma vez
   * basta, porque ela já volta sem o H.265.
   */
  private canReconnect(): boolean {
    return (
      receivesHevc() &&
      this.room.state === ConnectionState.Connected &&
      !this.room.localParticipant.getTrackPublication(Track.Source.ScreenShare)
    )
  }

  /** O servidor escolhe o codec pelo que a conexão anunciou: só uma nova muda isso. */
  private reconnectWithoutHevc(): void {
    setHevcDropped(true)
    for (const userId of this.watched) this.held.hold(userId, HOLD_RECONNECT_MS)
    // Falhou: o SDK segue o caminho dele de queda (Reconnecting, Disconnected).
    void this.room.simulateScenario('full-reconnect').catch(() => {})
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
