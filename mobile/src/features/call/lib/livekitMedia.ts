import { AudioSession } from '@livekit/react-native'
import { ConnectionState, DisconnectReason, Room, RoomEvent, Track, type LocalAudioTrack, type LocalVideoTrack, type VideoTrack } from 'livekit-client'
import { isMaestroIdentity } from '../../music/lib/music'
import { asCallQuality, type CallQuality } from './connectionQuality'
import type { CallMedia, MediaConnection } from './callMedia'
import type { MicProcessing } from './micProcessing'
import { clearCameraTracks, setCameraTrack } from './livekitCamera'
import { useCameraPrefsStore } from '../store/cameraPrefsStore'
import { useLiveAspectStore } from '../store/liveAspectStore'
import { createNativeTracks, releaseNativeTrack } from './releaseNativeTrack'
import { clearActiveCallStats, setActiveCallStats, type CallStatsReader } from './callStatsSource'
import { openScreenAudio } from './livekitScreenAudio'
import { createLiveKitStats } from './livekitStats'
import { publishAllowed, type PublishAllowed } from './publishPermissions'
import { createRemoteScreens } from './remoteScreens'
import { CALL_ROOM_OPTIONS } from './roomOptions'
import { createScreenAudioShare } from './screenAudioShare'
import { mediaOwner } from './screenIdentity'
import { DEFAULT_SCREEN_QUALITY, tuneScreenTrack } from './screenQuality'
import { createScreenTracks } from './screenTracks'
import { sealTransports } from './sealTransports'
import { disableVideoStartBitrate } from './startBitrate'
import { peerVolumes, type RemoteVolumes } from './userVolume'

// Os arquivos do app que falam com o SDK do LiveKit (ADR 0023): este, livekitScreen.tsx (que só desenha a
// transmissão) e livekitScreenAudio.ts (o som da minha tela). Este fica fora da cobertura do Jest (módulo nativo): a
// lógica toda está no callController e em remoteScreens.ts,
// testado com uma CallMedia falsa. Provado no aparelho (PR B); a transmissão de tela ainda não (ADR 0027).

// O que eu escolhi para cada voz e cada transmissão (até 200%); quem não está aqui fica em 100%.
let volumes: RemoteVolumes = { master: 1, music: 1, voice: {}, stream: {} }

/** Volume 0 silencia quem chega (voz e transmissão) sem sair da sala: é o "fone" do painel do usuário. Com fone, vale o de cada pessoa. */
const setRemoteVolume = (room: Room, listening: boolean): void => {
  room.remoteParticipants.forEach((p) => {
    const id = mediaOwner(p.identity)
    const { voice, stream } = peerVolumes(volumes, { id, maestro: isMaestroIdentity(id) }, listening)
    p.setVolume(voice)
    p.setVolume(stream, Track.Source.ScreenShareAudio)
  })
}

// O som da minha transmissão (docs/adr/0122): liga depois da tela e acaba junto com ela.
const screenAudio = createScreenAudioShare(openScreenAudio)

// A faixa de vídeo da transmissão que estou assistindo, por pessoa (a tela de assistir lê daqui).
const screenTracks = createScreenTracks<VideoTrack>()

/** A faixa de vídeo da transmissão de `userId`, se estou assistindo. */
export const getScreenTrack = (userId: string): VideoTrack | undefined => screenTracks.get(userId)

/** Avisa quando a faixa de `userId` chega ou sai. Devolve o "desligar". */
export const onScreenTrack = screenTracks.onChange

/** Desliga a minha transmissão e libera a captura nativa (senão o serviço de captura de tela do Android fica preso). */
async function stopScreenShare(current: Room): Promise<void> {
  const track = current.localParticipant.getTrackPublication(Track.Source.ScreenShare)?.track?.mediaStreamTrack
  await screenAudio.stop().catch(() => {})
  await current.localParticipant.setScreenShareEnabled(false).catch(() => {})
  releaseNativeTrack(track)
}

/** Desliga a minha câmera e libera a captura nativa (senão a câmera continua presa ao app). */
async function stopCamera(current: Room): Promise<void> {
  const track = current.localParticipant.getTrackPublication(Track.Source.Camera)?.track?.mediaStreamTrack
  await current.localParticipant.setCameraEnabled(false).catch(() => {})
  releaseNativeTrack(track)
}

/** Sai da sala: antes libera a captura de tela e a câmera (se houver) e só então desconecta. */
async function closeRoom(current: Room | null): Promise<void> {
  if (!current) return
  await stopScreenShare(current)
  await stopCamera(current)
  if (current.state !== ConnectionState.Disconnected) await current.disconnect()
}

/** Antes de publicar vídeo: sem isso a segunda faixa de vídeo derruba a transmissão (startBitrate.ts). */
function dropStartBitrate(current: Room): void {
  if (!disableVideoStartBitrate(current as never)) console.warn('[call] livekit-client mudou: start bitrate não desligado')
}

/** Sala nova, com as conexões seladas (sealTransports.ts). */
function openRoom(): Room {
  const room = new Room(CALL_ROOM_OPTIONS)
  if (!sealTransports(room as never)) console.warn('[call] livekit-client mudou: conexões não seladas')
  return room
}

/** Saída pedida pelo servidor ou por mim, não queda de rede (a telemetria não conta como "caiu", ADR 0070). */
const expectedDisconnect = (reason: DisconnectReason | undefined): boolean =>
  reason === DisconnectReason.PARTICIPANT_REMOVED || reason === DisconnectReason.ROOM_DELETED || reason === DisconnectReason.CLIENT_INITIATED

/** Como a sala caiu, para a pessoa saber o motivo. */
function droppedAs(reason: DisconnectReason | undefined): MediaConnection {
  if (reason === DisconnectReason.DUPLICATE_IDENTITY) return 'replaced'
  return reason === DisconnectReason.PARTICIPANT_REMOVED ? 'removed' : 'disconnected'
}

/** Faixas que capturam no aparelho (tela e câmera): liberadas no nativo ao sair, senão a captura fica presa. */
const isNativeSource = (source: Track.Source): boolean => source === Track.Source.ScreenShare || source === Track.Source.Camera

export function createLiveKitMedia(): CallMedia {
  let room: Room | null = null
  /** Muda a cada conectar e desconectar: uma entrada que ficou para trás não abre (nem deixa aberta) a sala dela. */
  let session = 0
  let listening = true
  const speakerListeners = new Set<(ids: string[]) => void>()
  const connectionListeners = new Set<(state: MediaConnection, info?: { expected: boolean }) => void>()
  const screenListeners = new Set<(ids: string[]) => void>()
  const peerListeners = new Set<(peers: Record<string, string>) => void>()
  const qualityListeners = new Set<(userId: string, quality: CallQuality) => void>()
  const cameraListeners = new Set<(ids: string[]) => void>()
  const permissionListeners = new Set<(allowed: PublishAllowed) => void>()
  // Configurações > Voz e áudio (voiceProcessingSync manda logo ao abrir o app); sem nada, o padrão do SDK.
  let micProcessing: MicProcessing | undefined
  let screenQuality = DEFAULT_SCREEN_QUALITY
  const native = createNativeTracks()
  const screens = createRemoteScreens()
  // A telemetria lê o getStats() desta sala (docs/adr/0070).
  let stats: CallStatsReader | null = null

  const emitConnection = (state: MediaConnection, info?: { expected: boolean }): void => connectionListeners.forEach((l) => l(state, info))

  /** Quem está transmitindo a tela (eu e quem publicou a faixa de tela). */
  function emitScreens(current: Room): void {
    const ids = screens.sharers(current.remoteParticipants.values())
    if (current.localParticipant.isScreenShareEnabled) ids.push(current.localParticipant.identity)
    screenListeners.forEach((l) => l(ids))
  }

  /** Quem está com a câmera ligada (eu e quem publicou a faixa da câmera sem mudo). */
  function emitCameras(current: Room): void {
    const ids = [...current.remoteParticipants.values()].filter((p) => p.isCameraEnabled).map((p) => p.identity)
    if (current.localParticipant.isCameraEnabled) ids.push(current.localParticipant.identity)
    cameraListeners.forEach((l) => l(ids))
  }

  /** A faixa da câmera de alguém chegou ou saiu: guarda para desenhar e avisa quem está com a câmera ligada. */
  function cameraChanged(current: Room, userId: string, track: VideoTrack | undefined): void {
    setCameraTrack(userId, track)
    emitCameras(current)
  }

  /** Quem está na sala (sem mim): identidade -> nome do token. */
  function emitPeers(current: Room): void {
    const peers = Object.fromEntries([...current.remoteParticipants.values()].map((p) => [p.identity, p.name || '']))
    peerListeners.forEach((l) => l(peers))
  }

  /** O que o servidor me deixa publicar (muda com o cargo ou com o silêncio de um moderador). */
  const emitPermissions = (current: Room): void => permissionListeners.forEach((l) => l(publishAllowed(current.localParticipant.permissions)))

  /** Sem conseguir ajustar, a transmissão segue na qualidade em que está. */
  function tuneScreen(current: Room): void {
    const track = current.localParticipant.getTrackPublication(Track.Source.ScreenShare)?.track as LocalVideoTrack | undefined
    void tuneScreenTrack(track, screenQuality).catch(() => {})
  }

  /** Publiquei a tela (também quando a reconexão publica de novo): ajusta a qualidade. A câmera entra no desenho. */
  function localPublished(current: Room, source: Track.Source, track: VideoTrack | undefined): void {
    if (source === Track.Source.ScreenShare) tuneScreen(current)
    if (source === Track.Source.Camera) cameraChanged(current, current.localParticipant.identity, track)
  }

  /** O retrato da sala logo depois de entrar, com quem já transmitia antes de mim. */
  function emitAll(current: Room): void {
    current.remoteParticipants.forEach((p) => p.trackPublications.forEach((pub) => screens.published(p, pub)))
    emitScreens(current)
    emitPeers(current)
    emitCameras(current)
    emitPermissions(current)
  }

  function watch(next: Room): void {
    /** A sala que está fechando ainda avisa, e isso não pode valer para a chamada seguinte. */
    const stale = (): boolean => room !== next
    next.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      if (stale()) return
      const ids = speakers.map((s) => s.identity)
      speakerListeners.forEach((l) => l(ids))
    })
    next.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
      if (participant?.identity && !stale()) qualityListeners.forEach((l) => l(participant.identity, asCallQuality(quality)))
    })
    next.on(RoomEvent.Reconnecting, () => emitConnection('reconnecting'))
    next.on(RoomEvent.Reconnected, () => emitConnection('connected'))
    next.on(RoomEvent.Disconnected, (reason) => {
      if (stale()) return
      // Derrubado pelo servidor ou por outro aparelho: as publicações já sumiram, então libera pelo registro.
      void screenAudio.stop().catch(() => {})
      native.releaseAll()
      emitConnection(droppedAs(reason), { expected: expectedDisconnect(reason) })
    })
    next.on(RoomEvent.ParticipantConnected, () => {
      setRemoteVolume(next, listening)
      emitPeers(next)
    })
    next.on(RoomEvent.ParticipantDisconnected, () => emitPeers(next))
    // Ver a tela dos outros (e ouvir o som dela) só quando se pede: não desce sozinha.
    next.on(RoomEvent.TrackPublished, (pub, participant) => {
      screens.published(participant, pub)
      if (pub.source === Track.Source.ScreenShare) emitScreens(next)
    })
    next.on(RoomEvent.TrackUnpublished, () => {
      emitScreens(next)
      emitCameras(next)
    })
    next.on(RoomEvent.ParticipantPermissionsChanged, (_before, participant) => {
      if (participant === next.localParticipant && !stale()) emitPermissions(next)
    })
    next.on(RoomEvent.TrackMuted, () => emitCameras(next))
    next.on(RoomEvent.TrackUnmuted, () => emitCameras(next))
    next.on(RoomEvent.LocalTrackPublished, (pub) => {
      emitScreens(next)
      if (isNativeSource(pub.source)) native.keep(pub.track?.mediaStreamTrack)
      localPublished(next, pub.source, pub.track as VideoTrack | undefined)
    })
    next.on(RoomEvent.LocalTrackUnpublished, (pub) => {
      emitScreens(next)
      // Também quando o Android encerra a captura (pela barra do sistema): o som não fica sem a tela.
      if (pub.source === Track.Source.ScreenShare) void screenAudio.stop().catch(() => {})
      native.release(pub.track?.mediaStreamTrack)
      if (pub.source === Track.Source.Camera) cameraChanged(next, next.localParticipant.identity, undefined)
    })
    next.on(RoomEvent.TrackSubscribed, (track, pub, participant) => {
      if (track.source === Track.Source.Camera) return cameraChanged(next, participant.identity, track as VideoTrack)
      if (track.source !== Track.Source.ScreenShare) return
      useLiveAspectStore.getState().set(mediaOwner(participant.identity), pub.dimensions)
      screenTracks.arrived(mediaOwner(participant.identity), track as VideoTrack)
    })
    next.on(RoomEvent.TrackUnsubscribed, (track, _pub, participant) => {
      if (track.source === Track.Source.Camera) return cameraChanged(next, participant.identity, undefined)
      if (track.source !== Track.Source.ScreenShare) return
      screenTracks.left(mediaOwner(participant.identity), track as VideoTrack)
    })
  }

  return {
    async connect(url, token) {
      const mine = ++session
      await AudioSession.startAudioSession()
      if (mine !== session) return
      const next = openRoom()
      watch(next)
      room = next
      await next.connect(url, token)
      if (mine !== session) return void (await next.disconnect())
      dropStartBitrate(next)
      setRemoteVolume(next, listening)
      emitAll(next)
      setActiveCallStats((stats = createLiveKitStats(next, () => screenQuality)))
    },
    async disconnect() {
      const current = room
      const mine = ++session
      room = null
      if (stats) clearActiveCallStats(stats)
      screenTracks.clear()
      screens.reset()
      clearCameraTracks()
      await closeRoom(current)
      native.releaseAll()
      if (mine === session) await AudioSession.stopAudioSession()
    },
    async setMicEnabled(on) {
      await room?.localParticipant.setMicrophoneEnabled(on, micProcessing)
    },
    async setMicProcessing(options) {
      micProcessing = options
      // Já capturando: nova captura com o tratamento novo, sem despublicar (o mudo continua mudo).
      const mic = room?.localParticipant.getTrackPublication(Track.Source.Microphone)?.track as LocalAudioTrack | undefined
      await mic?.restartTrack(options)
    },
    audioOutputs: () => AudioSession.getAudioOutputs(),
    selectAudioOutput: (output) => AudioSession.selectAudioOutput(output),
    async setScreenShareEnabled(on) {
      if (!on && room) await stopScreenShare(room)
      else await room?.localParticipant.setScreenShareEnabled(on)
    },
    setScreenQuality(next) {
      screenQuality = next
      if (room) tuneScreen(room)
    },
    async shareScreenAudio(url, token) {
      const video = room?.localParticipant.getTrackPublication(Track.Source.ScreenShare)?.track?.mediaStreamTrack
      return video ? screenAudio.start({ url, token, videoTrackId: video.id }) : false
    },
    async setCameraEnabled(on) {
      if (!room) return
      if (!on) return stopCamera(room)
      await room.localParticipant.setCameraEnabled(true, { facingMode: useCameraPrefsStore.getState().facing })
    },
    async flipCamera() {
      const track = room?.localParticipant.getTrackPublication(Track.Source.Camera)?.track as LocalVideoTrack | undefined
      if (!track) return
      await track.restartTrack({ facingMode: useCameraPrefsStore.getState().flip() })
    },
    onCameras(listener) {
      cameraListeners.add(listener)
      return () => cameraListeners.delete(listener)
    },
    watchScreen(userId, on) {
      if (room) screens.watch(room.remoteParticipants.values(), userId, on)
    },
    setListening(on) {
      listening = on
      if (room) setRemoteVolume(room, on)
    },
    setVolumes(next) {
      volumes = next
      if (room) setRemoteVolume(room, listening)
    },
    onSpeakers(listener) {
      speakerListeners.add(listener)
      return () => speakerListeners.delete(listener)
    },
    onQuality(listener) {
      qualityListeners.add(listener)
      return () => qualityListeners.delete(listener)
    },
    onPeers(listener) {
      peerListeners.add(listener)
      return () => peerListeners.delete(listener)
    },
    onScreens(listener) {
      screenListeners.add(listener)
      return () => screenListeners.delete(listener)
    },
    onPermissions(listener) {
      permissionListeners.add(listener)
      return () => permissionListeners.delete(listener)
    },
    onConnection(listener) {
      connectionListeners.add(listener)
      return () => connectionListeners.delete(listener)
    }
  }
}
