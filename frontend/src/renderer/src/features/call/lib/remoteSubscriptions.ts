import { VideoQuality } from 'livekit-client'
import { wantsSubscription, type TrackSourceName } from './callMedia'
import { mediaOwner } from './screenIdentity'
import { pruneWatched } from './screenWatch'
import { samePause, videoEnabled, type VideoPauseState } from './screenVideoPause'

// O que baixar de cada pessoa na chamada: voz e câmera sempre, tela (e o som
// dela) só de quem estou assistindo. Com a janela fora da tela (minimizada ou na
// bandeja), ou a live fora da área visível do app, o vídeo fica pausado no
// servidor: ninguém está vendo, e decodificar e desenhar uma live a 30-60 qps
// custa CPU e GPU que o jogo precisa. O som segue, e a live na janela flutuante
// não pausa (ver screenVideoPause.ts). A live pelo helper nativo
// (`<id>:screen`) conta como a do dono; a minha, só o vídeo (a minha prévia).
// Quando o meu decodificador não dá conta da live de alguém, ela vem na camada
// de baixo (screenReceiveWatch, docs/adr/0073). Também vem nela a live que está
// pequena na minha tela (liveLayer).

export interface RemotePublicationLike {
  source: string
  kind: string
  readonly isDesired: boolean
  setSubscribed(subscribed: boolean): void
  setEnabled(enabled: boolean): void
  setVideoQuality?(quality: VideoQuality): void
}

export interface RemoteParticipantLike {
  identity: string
  trackPublications: Map<string, RemotePublicationLike>
}

export class RemoteSubscriptions {
  private watched = new Set<string>()
  /** O meu helper nativo transmitindo (identidade na sala), ou null. */
  private ownScreen: string | null = null
  private ownPreview = true
  private pause: VideoPauseState = { windowHidden: false, offscreen: new Set(), pip: null }
  /** Identidade → a live dela na camada de baixo (true) ou de volta à de cima (false). */
  private decodeLimited = new Map<string, boolean>()
  /** Lives (userId) pequenas na minha tela: a camada de baixo basta. */
  private small: ReadonlySet<string> = new Set()
  /** Lives que já foram pequenas: ao crescer, a de cima precisa ser pedida de volta. */
  private resized = new Set<string>()
  /** Identidades com o vídeo da live solto para ser assinado de novo (screenReception). */
  private renewing = new Set<string>()

  setWatched(userIds: string[]): void {
    this.watched = new Set(userIds)
  }

  /** `preview`: a minha prévia vem do servidor (Linux); no Windows o helper a manda. */
  setOwnScreen(identity: string | null, preview = true): void {
    this.ownScreen = identity
    this.ownPreview = preview
  }

  /** Quem parou de transmitir sai dos assistidos (se voltar, começa pausada). */
  prune(availableScreens: string[]): void {
    this.watched = new Set(pruneWatched([...this.watched], availableScreens))
  }

  /** O meu decodificador não dá conta da live dessa identidade (ou voltou a dar). */
  setDecodeLimited(identity: string, low: boolean): void {
    this.decodeLimited.set(identity, low)
  }

  /** Quem está com a live pequena na minha tela agora. */
  setSmall(userIds: ReadonlySet<string>): void {
    this.small = userIds
    for (const id of userIds) this.resized.add(id)
  }

  /** Solta o vídeo da live dessa identidade (true) ou libera a assinatura nova; true se mudou. */
  setRenewing(identity: string, on: boolean): boolean {
    if (this.renewing.has(identity) === on) return false
    if (on) this.renewing.add(identity)
    else this.renewing.delete(identity)
    return true
  }

  /** true se mudou (quem chama reaplica). */
  setPause(pause: VideoPauseState): boolean {
    const same = samePause(this.pause, pause)
    this.pause = pause
    return !same
  }

  apply(participants: Iterable<RemoteParticipantLike>): void {
    for (const participant of participants) {
      if (participant.identity === this.ownScreen) this.applyOwn(participant)
      else this.applyPerson(participant)
    }
  }

  private applyPerson(participant: RemoteParticipantLike): void {
    const owner = mediaOwner(participant.identity)
    for (const publication of participant.trackPublications.values()) {
      const want =
        wantsSubscription(publication.source as TrackSourceName, owner, this.watched) &&
        !(publication.source === 'screen_share' && this.renewing.has(participant.identity))
      // Com autoSubscribe desligado, isDesired começa false.
      if (publication.isDesired !== want) publication.setSubscribed(want)
      if (want && publication.kind === 'video') this.applyVideo(participant.identity, owner, publication)
    }
  }

  /** O SDK só aceita pausar (e escolher a camada d)o que está assinado; repetir o mesmo valor é no-op. */
  private applyVideo(identity: string, owner: string, publication: RemotePublicationLike): void {
    publication.setEnabled(videoEnabled(publication.source, owner, this.pause))
    if (publication.source !== 'screen_share') return
    // Ninguém pediu a de baixo até agora: fica a escolha do servidor.
    if (!this.decodeLimited.has(identity) && !this.resized.has(owner)) return
    const low = this.decodeLimited.get(identity) || this.small.has(owner)
    publication.setVideoQuality?.(low ? VideoQuality.LOW : VideoQuality.HIGH)
  }

  /** A minha live nativa: vídeo só para a prévia, na camada de baixo; o som dela não volta (eco). */
  private applyOwn(participant: RemoteParticipantLike): void {
    for (const publication of participant.trackPublications.values()) {
      const want = this.ownPreview && publication.source === 'screen_share'
      if (publication.isDesired !== want) publication.setSubscribed(want)
      if (want) publication.setVideoQuality?.(VideoQuality.LOW)
    }
  }
}
