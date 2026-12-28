import type { CallQuality } from './connectionQuality'
import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useSpeakingStore } from '../store/speakingStore'
import type { CallMedia, MediaConnection } from './callMedia'
import { createCallController, type ControllerDeps } from './callController'
import type { PublishAllowed } from './publishPermissions'

// A chamada com mídia, API e WebSocket falsos, para os testes do controlador e das partes dele.

/** O controlador do teste anterior ainda ouviria a sessão deste. */
let dispose = (): void => {}

export function rig(over: Partial<ControllerDeps> = {}) {
  let connection: (s: MediaConnection) => void = () => {}
  let speakers: (ids: string[]) => void = () => {}
  let screens: (ids: string[]) => void = () => {}
  let peers: (p: Record<string, string>) => void = () => {}
  let cameras: (ids: string[]) => void = () => {}
  let quality: (id: string, q: CallQuality) => void = () => {}
  let permissions: (allowed: PublishAllowed) => void = () => {}
  const media: jest.Mocked<CallMedia> = {
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    setMicEnabled: jest.fn().mockResolvedValue(undefined),
    setMicProcessing: jest.fn().mockResolvedValue(undefined),
    setListening: jest.fn(),
    setVolumes: jest.fn(),
    setScreenQuality: jest.fn(),
    audioOutputs: jest.fn().mockResolvedValue([]),
    selectAudioOutput: jest.fn().mockResolvedValue(undefined),
    setScreenShareEnabled: jest.fn().mockResolvedValue(undefined),
    shareScreenAudio: jest.fn().mockResolvedValue(true),
    setCameraEnabled: jest.fn().mockResolvedValue(undefined),
    flipCamera: jest.fn().mockResolvedValue(undefined),
    onCameras: jest.fn((l) => {
      cameras = l
      return () => {}
    }),
    watchScreen: jest.fn(),
    onScreens: jest.fn((l) => {
      screens = l
      return () => {}
    }),
    onPeers: jest.fn((l) => {
      peers = l
      return () => {}
    }),
    onQuality: jest.fn((l) => {
      quality = l
      return () => {}
    }),
    onPermissions: jest.fn((l) => {
      permissions = l
      return () => {}
    }),
    onSpeakers: jest.fn((l) => {
      speakers = l
      return () => {}
    }),
    onConnection: jest.fn((l) => {
      connection = l
      return () => {}
    })
  }
  const deps: ControllerDeps = {
    api: {
      startCall: jest.fn().mockResolvedValue({ id: 'c1', type: 'channel', status: 'active' }),
      canJoinChannel: jest.fn().mockResolvedValue(undefined),
      acceptCall: jest.fn().mockResolvedValue(undefined),
      getCallToken: jest.fn().mockResolvedValue({ token: 'tok' }),
      getScreenToken: jest.fn().mockResolvedValue({ token: 'tok-tela' }),
      endCallRequest: jest.fn().mockResolvedValue({ message: 'ok' }),
      getCallState: jest.fn().mockResolvedValue({ call: { id: 'c1', status: 'active' }, participants: [] })
    },
    media,
    ws: { send: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() },
    liveKitUrl: 'wss://sala.exemplo',
    controls: () => ({ muted: false, deafened: false }),
    ensureMicPermission: jest.fn().mockResolvedValue(true),
    ensureCameraPermission: jest.fn().mockResolvedValue(true),
    ...over
  }
  const controller = createCallController(deps)
  dispose()
  dispose = controller.dispose
  return { deps, media, controller, emitConnection: (s: MediaConnection) => connection(s), emitSpeakers: (ids: string[]) => speakers(ids), emitScreens: (ids: string[]) => screens(ids), emitPeers: (p: Record<string, string>) => peers(p), emitCameras: (ids: string[]) => cameras(ids), emitQuality: (id: string, q: CallQuality) => quality(id, q), emitPermissions: (allowed: PublishAllowed) => permissions(allowed) }
}

/** Volta tudo ao estado de quem não está em chamada nenhuma. */
export function resetCallStores(): void {
  useCallSessionStore.getState().reset()
  useParticipantsStore.getState().reset()
  useIncomingCallStore.getState().clear()
  useCallNoticeStore.getState().dismiss()
  useSpeakingStore.getState().reset()
  useScreenShareStore.getState().reset()
  useAnnouncedLivesStore.getState().reset()
  useCameraStore.getState().reset()
}
