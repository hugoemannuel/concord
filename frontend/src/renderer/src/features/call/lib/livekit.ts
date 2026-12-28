import {
  ConnectionState,
  DisconnectReason,
  Room,
  RoomEvent,
  Track,
  type LocalTrackPublication
} from 'livekit-client'
import { ScreenReception } from './screenReception'
import { groupTracks, listScreenPublishers, StreamCache, type MediaKind } from './callMedia'
import { remoteEntries } from './remoteEntries'
import { isScreenHelper } from './screenIdentity'
import { canPublishSource, type PublishSource } from './mediaPermissions'
import { asCallQuality, type CallQuality, type QualityDetails } from './connectionQuality'
import { CallQualityReader } from './callQualityReader'
import { MicPublisher } from './micPublisher'
import { StreamUnpublisher } from './streamUnpublisher'
import type { ScreenShareQuality } from './screenShareQuality'
import { stopBackupCopies } from './screenBackup'
import { installVideoOffer } from './videoOffer'
import { ScreenSender } from './screenSender'
import type { ScreenEncoderInfo } from './screenEncoderInfo'
import type { ScreenStatsInput } from './screenStats'
import { RemoteEncoders, serveScreenEncoder } from './screenEncoderRpc'
import { readCallReport } from './callStatsReport'
import { noteWatchedScreens } from './screenFirstFrame'
import {
  clearActiveScreenStats,
  readScreenStatsInput,
  setActiveScreenStats
} from './screenStatsSource'

// Mídia das chamadas via SFU (LiveKit): cada pessoa envia uma cópia de cada
// track para o servidor, que distribui para os demais. Substitui o mesh P2P.

export interface RemoteMedia {
  /** userId -> microfone */
  streams: Record<string, MediaStream>
  /** userId -> vídeo da tela */
  screenStreams: Record<string, MediaStream>
  /** userId -> som da tela (jogo, vídeo…) */
  screenAudioStreams: Record<string, MediaStream>
  /** userId -> câmera */
  videoStreams: Record<string, MediaStream>
  /** userId -> nome de quem está na sala de mídia (com ou sem tracks) */
  mediaPeers: Record<string, string>
  /** userIds com tela publicada (assistida ou não — a não assistida não é baixada) */
  availableScreens: string[]
  /**
   * Sala reconectando: os participantes somem por um instante sem terem saído
   * nem parado de transmitir — quem assiste não deve perder o que assistia.
   */
  reconnecting?: boolean
}

export interface CallMediaHandlers {
  onRemoteMedia: (media: RemoteMedia) => void
  /**
   * Queda que o LiveKit não conseguiu recuperar (não chamado em disconnect()).
   * `reason`: DisconnectReason do SDK, quando ele informa.
   */
  onConnectionLost: (reason?: number) => void
  /** O canal de controle com o servidor de voz abriu; falta a mídia (WebRTC). */
  onSignalConnected?: () => void
  /** Qualidade da conexão de alguém mudou (identity = userId, inclusive o próprio). */
  onConnectionQuality?: (userId: string, quality: CallQuality) => void
  onReconnecting: () => void
  onReconnected: () => void
  /** Quem está falando agora (identity = userId), incluindo o próprio usuário. */
  onActiveSpeakers: (userIds: string[]) => void
  /**
   * As permissões de publicação do próprio usuário mudaram (cargo novo, canal
   * mudou, "silenciar no servidor"). Também chamado depois de conectar.
   */
  onPublishPermissions?: (allowed: { microphone: boolean; stream: boolean }) => void
  /** Um moderador tirou o usuário da sala (Desconectar da chamada). */
  onRemovedByModerator?: () => void
}

/** A minha live pelo helper nativo, como a CallMedia a enxerga. */
export interface NativeScreen {
  /** Identidade do helper na sala (`<meu id>:screen`). */
  identity: string
  /** A minha prévia é a própria live vinda do servidor (Linux); senão não a baixo. */
  previewFromServer: boolean
  statsInput(): ScreenStatsInput | null
  encoderInfo(): ScreenEncoderInfo | null
}

export class CallMedia {
  private room: Room
  private cache = new StreamCache<MediaStream>((tracks) => new MediaStream(tracks))
  private closing = false
  /** Tela/câmera pedidas antes disso são publicadas por quem chamou connect(). */
  private connected = false
  /** O que baixo da sala (lives, camada, pausa) e o meu decodificador. */
  private reception: ScreenReception
  private refreshQueued = false
  private mic = new MicPublisher(() => this.room.localParticipant)
  /** Tira da sala a câmera e a tela que desliguei. */
  private unpublisher: StreamUnpublisher
  /** Latência e perda de pacotes (tooltip de conexão ruim). */
  private quality: CallQualityReader
  /** A minha live (publicar e trocar a qualidade ao vivo). */
  private screen: ScreenSender
  /** O codificador de quem transmite, para o painel "Recebendo" (por RPC). */
  private remoteEncoders: RemoteEncoders
  /** A minha live pelo helper nativo (ADR 0031): identidade dele e o que ele mede. */
  private nativeScreen: NativeScreen | null = null

  constructor(private readonly handlers: CallMediaHandlers) {
    installVideoOffer()
    this.room = new Room({
      // Os streams vão para <video>/<audio> próprios da UI, não para elementos
      // anexados pelo SDK — adaptiveStream depende deles, então fica desligado.
      adaptiveStream: false,
      dynacast: true,
      // Quem para a tela e a câmera é o store: paradas pelo SDK quando a sala cai, elas
      // voltariam mortas na conexão seguinte. A cópia da reserva, só daqui: stopBackupCopies.
      stopLocalTrackOnUnpublish: false,
      publishDefaults: {
        dtx: true,
        red: true,
        simulcast: true,
        // A qualidade de tela é definida por publicação, não pela sala.
        videoCodec: 'vp8'
      }
    })
    this.unpublisher = new StreamUnpublisher(this.room.localParticipant)
    this.quality = new CallQualityReader(this.room, () => this.closing)
    this.screen = new ScreenSender(
      this.room.localParticipant,
      () => this.connected && this.room.state === ConnectionState.Connected
    )
    setActiveScreenStats(this)
    this.remoteEncoders = new RemoteEncoders(this.room)
    serveScreenEncoder(this.room, async () =>
      this.nativeScreen ? this.nativeScreen.encoderInfo() : this.screen.encoderInfo()
    )

    // Rajadas de eventos viram uma emissão só, depois do handler do SDK. Numa
    // reconexão completa ele desmonta todos os participantes e só depois muda
    // o estado para Reconnecting — emitir no meio leria "pararam de transmitir".
    const refresh = (): void => {
      if (this.refreshQueued) return
      this.refreshQueued = true
      queueMicrotask(() => {
        this.refreshQueued = false
        if (!this.closing) this.emitRemoteMedia()
      })
    }
    this.reception = new ScreenReception(this.room, refresh)
    const published = (): void => {
      this.reception.apply()
      refresh()
    }
    this.room
      .on(RoomEvent.TrackPublished, published)
      .on(RoomEvent.TrackUnpublished, refresh)
      .on(RoomEvent.LocalTrackPublished, (publication) => this.localPublished(publication))
      .on(RoomEvent.LocalTrackUnpublished, ({ track }) => stopBackupCopies(track))
      .on(RoomEvent.TrackSubscribed, refresh)
      .on(RoomEvent.TrackUnsubscribed, (_track, _publication, { identity }) => {
        this.reception.unsubscribed(identity)
        refresh()
      })
      .on(RoomEvent.TrackMuted, refresh)
      .on(RoomEvent.TrackUnmuted, refresh)
      .on(RoomEvent.ParticipantConnected, published)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.ParticipantNameChanged, refresh)
      .on(RoomEvent.ParticipantPermissionsChanged, (_prev: unknown, participant?: unknown) => {
        // Só importam as permissões do próprio usuário.
        if (participant && participant !== this.room.localParticipant) return
        this.emitPublishPermissions()
      })
      .on(RoomEvent.SignalConnected, () => {
        if (!this.closing) this.handlers.onSignalConnected?.()
      })
      .on(
        RoomEvent.ConnectionQualityChanged,
        (quality: unknown, participant?: { identity?: string }) => {
          if (this.closing || !participant?.identity || isScreenHelper(participant.identity)) return
          this.handlers.onConnectionQuality?.(participant.identity, asCallQuality(quality))
        }
      )
      .on(RoomEvent.Reconnecting, () => this.handlers.onReconnecting())
      .on(RoomEvent.Reconnected, () => {
        // Assina de novo o que eu assistia e só então poda quem de fato parou.
        this.reception.reconnected()
        this.emitRemoteMedia()
        this.handlers.onReconnected()
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) =>
        this.handlers.onActiveSpeakers(speakers.map((p) => p.identity))
      )
      .on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
        if (this.closing || reason === DisconnectReason.CLIENT_INITIATED) return
        if (reason !== undefined && reason === DisconnectReason.PARTICIPANT_REMOVED) {
          this.handlers.onRemovedByModerator?.()
          return
        }
        this.handlers.onConnectionLost(reason)
      })
  }

  async connect(url: string, token: string, mic: MediaStreamTrack, muted: boolean): Promise<void> {
    // Assinatura manual: tela e som da tela só de quem estou assistindo.
    await this.room.connect(url, token, { autoSubscribe: false })
    // TrackPublished não dispara para o que já estava publicado ao entrar.
    this.reception.apply()
    this.mic.setTrack(mic)
    // Sem permissão de falar o microfone nem é publicado: a pessoa entra e
    // escuta. Se a permissão chegar depois, ensureMic publica.
    if (this.canPublish('microphone')) {
      await this.mic.publish(muted)
    }
    this.connected = true
    this.emitRemoteMedia()
    this.emitPublishPermissions()
  }

  /** RTT até o SFU pelas estatísticas públicas das tracks, inclusive em modo ouvinte. */
  getLatency(): Promise<number | null> {
    return this.quality.latency()
  }

  /** Perda de pacotes e latência para o tooltip de conexão ruim (ver CallQualityReader). */
  getQualityDetails(
    userIds: string[],
    selfId: string | null
  ): Promise<Record<string, QualityDetails>> {
    return this.quality.details(userIds, selfId)
  }

  /** getStats() do vídeo da live, para o painel de estatísticas (só com ele aberto). */
  async readScreenStats(userId: string, local: boolean): Promise<ScreenStatsInput | null> {
    if (this.closing) return null
    if (local && this.nativeScreen) return this.nativeScreen.statsInput()
    const input = await readScreenStatsInput(this.room, userId, local)
    if (!input) return null
    return input.local
      ? { ...input, quality: this.screen.current() }
      : { ...input, encoder: this.remoteEncoders.get(userId) }
  }

  /** getStats() da voz, para a telemetria das calls (features/observability). */
  readCallStats(): Promise<RTCStatsReport | null> {
    return this.closing ? Promise.resolve(null) : readCallReport(this.room)
  }

  /** Pode publicar essa fonte, segundo as permissões que o servidor deu. */
  canPublish(source: PublishSource): boolean {
    return canPublishSource(this.room.localParticipant.permissions, source)
  }

  private emitPublishPermissions(): void {
    const microphone = this.canPublish('microphone')
    if (!microphone) this.mic.stop()
    this.handlers.onPublishPermissions?.({
      microphone,
      stream: this.canPublish('screen_share')
    })
  }

  /** Publica o microfone se agora pode e ainda não está publicado. */
  async ensureMic(muted: boolean): Promise<void> {
    if (!this.connected || !this.canPublish('microphone')) return
    await this.mic.ensure(muted)
  }

  setMicMuted(muted: boolean): Promise<void> {
    return this.mic.setMuted(muted)
  }

  /** Troca o microfone publicado (outro dispositivo) sem sair da sala. */
  replaceMic(track: MediaStreamTrack): Promise<void> {
    return this.mic.replace(track)
  }

  /**
   * Troca a câmera publicada (outro dispositivo ou o stream do efeito de fundo)
   * sem despublicar: SID e assinantes continuam. Sem câmera publicada não faz nada.
   */
  async replaceCamera(stream: MediaStream): Promise<void> {
    const [video] = stream.getVideoTracks()
    const publication = this.room.localParticipant.getTrackPublication(Track.Source.Camera)
    if (!video || !publication?.track) return
    // userProvidedTrack: o SDK não para a track antiga — o store é o dono.
    await publication.track.replaceTrack(video, true)
  }

  async publishScreen(stream: MediaStream): Promise<void> {
    if (!this.connected) return
    if (!this.canPublish('screen_share')) throw new Error('no_stream_permission')
    await this.screen.publish(stream)
  }

  async publishCamera(stream: MediaStream): Promise<void> {
    if (!this.connected) return
    if (!this.canPublish('camera')) throw new Error('no_stream_permission')
    const [video] = stream.getVideoTracks()
    if (!video) return
    await this.room.localParticipant.publishTrack(video, {
      source: Track.Source.Camera,
      name: 'camera'
    })
  }

  updateScreenQuality(stream: MediaStream, quality: ScreenShareQuality): Promise<void> {
    return this.screen.update(stream, quality)
  }

  /** Tira da sala e para a live ou a câmera. */
  async unpublish(stream: MediaStream): Promise<void> {
    this.screen.stop(stream)
    if (this.connected) await this.unpublisher.unpublish(stream)
  }

  /** Entrou na sala uma faixa minha, talvez pelo SDK (conexão refeita): vale o que mudou no meio. */
  private localPublished(publication: LocalTrackPublication): void {
    void this.mic.republished(publication).catch(() => {})
    void this.unpublisher.published(publication).catch(() => {})
  }

  /** A minha live passou a sair (ou deixou de sair) pelo helper nativo. */
  setNativeScreen(native: NativeScreen | null): void {
    this.nativeScreen = native
    this.reception.setOwnScreen(native?.identity ?? null, native?.previewFromServer)
  }

  /** Passa a baixar a tela (e o som dela) só dessas pessoas. */
  setWatchedScreens(userIds: string[]): void {
    noteWatchedScreens(userIds)
    this.reception.setWatched(userIds)
  }

  disconnect(): void {
    this.closing = true
    noteWatchedScreens([])
    clearActiveScreenStats(this)
    this.reception.stop()
    this.screen.stop()
    this.cache.clear()
    void this.room.disconnect(false)
    this.mic.stop()
  }

  private emitRemoteMedia(): void {
    const { entries, publications, mediaPeers } = remoteEntries(
      this.room.remoteParticipants.values(),
      this.nativeScreen?.identity ?? null
    )

    const grouped = groupTracks(entries)
    const inUse = new Set<string>()
    const toStreams = (kind: MediaKind): Record<string, MediaStream> => {
      const out: Record<string, MediaStream> = {}
      for (const [userId, tracks] of Object.entries(grouped[kind])) {
        const key = `${userId}:${kind}`
        inUse.add(key)
        out[userId] = this.cache.get(key, tracks)
      }
      return out
    }

    const availableScreens = listScreenPublishers(publications)
    const reconnecting = this.room.state !== ConnectionState.Connected
    // Parou de transmitir: sai dos assistidos — se voltar, começa pausada de novo.
    // Reconectando, a lista está vazia por engano: poda no Reconnected.
    const screens = toStreams('screen')
    if (!reconnecting) this.reception.prune(availableScreens, screens)

    const media: RemoteMedia = {
      streams: toStreams('voice'),
      ...this.reception.keepScreens(screens, availableScreens),
      screenAudioStreams: toStreams('screenAudio'),
      videoStreams: toStreams('camera'),
      mediaPeers,
      reconnecting
    }
    this.cache.prune(inUse)
    this.handlers.onRemoteMedia(media)
  }
}
