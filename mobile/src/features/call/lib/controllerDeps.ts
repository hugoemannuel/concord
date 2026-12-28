import type { CallInfo, CallStateResponse, StartCallInput } from '../api/calls'
import type { CallMedia } from './callMedia'
import type { LocalControls } from './voiceState'

/** O que o controlador da chamada precisa do resto do app. Injetado: nos testes a mídia, a API e o WebSocket são falsos. */
export interface ControllerDeps {
  api: {
    startCall: (input: StartCallInput) => Promise<CallInfo>
    canJoinChannel: (channelId: string) => Promise<void>
    getCallToken: (callId: string) => Promise<{ token: string }>
    getScreenToken: (callId: string) => Promise<{ token: string }>
    endCallRequest: (callId: string) => Promise<unknown>
    getCallState: (callId: string) => Promise<CallStateResponse>
    acceptCall: (callId: string) => Promise<void>
  }
  media: CallMedia
  ws: { send: (type: string, payload: Record<string, unknown>) => void; subscribe: (room: string) => void; unsubscribe: (room: string) => void }
  liveKitUrl: string
  /** Mudo e fone do painel do usuário (voiceControlsStore). */
  controls: () => LocalControls
  ensureMicPermission: () => Promise<boolean>
  ensureCameraPermission: () => Promise<boolean>
  meId?: () => string | null
}
