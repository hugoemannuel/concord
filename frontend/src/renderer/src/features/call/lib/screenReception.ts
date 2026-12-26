import { RemoteSubscriptions, type RemoteParticipantLike } from './remoteSubscriptions'
import { ScreenReceiveWatch, type ReceiveParticipantLike } from './screenReceiveWatch'
import { reportHevcDecodeFailure } from './screenHevcFailure'
import { watchVideoPause } from './screenVideoPause'

// O que eu baixo da sala: quais lives, em que camada, pausadas ou não, e se o
// meu decodificador dá conta delas (ADR 0073). O CallMedia delega para cá.

/** O pedaço da Room do livekit-client que a recepção usa. */
export interface ReceptionRoom {
  remoteParticipants: ReadonlyMap<string, RemoteParticipantLike & ReceiveParticipantLike>
}

export class ScreenReception {
  /** O que baixar de cada pessoa (tela só de quem assisto; vídeo pausado fora de vista). */
  private readonly subscriptions = new RemoteSubscriptions()
  private readonly watch: ScreenReceiveWatch
  private readonly stopPauseWatch: () => void
  /** O meu helper nativo na sala. */
  private ownScreen: string | null = null

  constructor(private readonly room: ReceptionRoom) {
    this.watch = new ScreenReceiveWatch({
      // A prévia da minha live nativa não conta (é o meu próprio envio).
      participants: () =>
        [...room.remoteParticipants.values()].filter((p) => p.identity !== this.ownScreen),
      onOverload: (identity, low) => {
        this.subscriptions.setDecodeLimited(identity, low)
        this.apply()
      },
      onHevcFailed: (userId, rates) => void reportHevcDecodeFailure(userId, rates)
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
    this.subscriptions.prune(availableScreens)
  }

  stop(): void {
    this.watch.stop()
    this.stopPauseWatch()
  }
}
