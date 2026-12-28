import { realtime } from '../../../shared/api/realtime'
import { LIVEKIT_URL } from '../../../shared/lib/config'
import { useAuthStore } from '../../auth/store/authStore'
import { connectionProbe } from '../../observability/lib/callTelemetryState'
import { trackDucking } from '../../music/lib/musicDucking'
import { useMusicPrefsStore } from '../../music/store/musicPrefsStore'
import { useOutputVolumeStore } from '../../voice/store/outputVolumeStore'
import { usePushToTalkStore } from '../../voice/store/pushToTalkStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { acceptCall, canJoinChannel, endCallRequest, getCallState, getCallToken, getScreenToken, startCall } from '../api/calls'
import { trackArrivals } from './arrivalSync'
import { bindAudioOutput } from './audioOutput'
import { createCallController } from './callController'
import { createLiveKitMedia } from './livekitMedia'
import { ensureCameraPermission } from './cameraPermission'
import { gateMic } from './micGate'
import { ensureMicPermission } from './micPermission'
import { bindScreenQuality } from './screenQualitySync'
import { bindVoiceProcessing } from './voiceProcessingSync'
import { findChannelCallId, setKnockDeps } from './knockFlow'
import { playSound } from './sounds/soundPlayer'
import { trackCallClock } from '../store/callClockStore'
import { useCameraPrefsStore } from '../store/cameraPrefsStore'
import { useUserAudioStore } from '../store/userAudioStore'

// A sonda da telemetria anota em que etapa a entrada falhou e quando a voz caiu (docs/adr/0070).
const media = gateMic(connectionProbe.media(createLiveKitMedia()))
// Configurações > Voz e áudio valem desde a primeira captura e mudam na hora, até no meio da chamada.
bindVoiceProcessing(media)
// O volume de cada pessoa e o meu mudo ficam salvos no aparelho: quem fechou o app mudo volta mudo.
void useUserAudioStore.getState().hydrate()
void useVoiceControlsStore.getState().hydrate()
void usePushToTalkStore.getState().hydrate()
void useOutputVolumeStore.getState().hydrate()
void useCameraPrefsStore.getState().hydrate()
bindScreenQuality(media)
bindAudioOutput({ list: () => media.audioOutputs(), select: (output) => media.selectAudioOutput(output) })
// O cronômetro da chamada segue as fases da sessão (minimizar a tela não reinicia).
trackCallClock()
trackArrivals()
// A música do Maestro baixa quando alguém fala.
void useMusicPrefsStore.getState().hydrate()
trackDucking()

/** A chamada do app, com a mídia, a API e o WebSocket reais. Um só objeto: telas e hooks falam com ele. */
export const callController = createCallController({
  api: { ...connectionProbe.api({ startCall, getCallToken, endCallRequest, getCallState }), canJoinChannel, acceptCall, getScreenToken },
  media,
  ws: {
    send: (type, payload) => realtime.sendEvent(type, payload),
    subscribe: (room) => realtime.subscribe(room),
    unsubscribe: (room) => realtime.unsubscribe(room)
  },
  liveKitUrl: LIVEKIT_URL,
  controls: () => {
    const { muted, deafened } = useVoiceControlsStore.getState()
    return { muted, deafened }
  },
  ensureMicPermission,
  ensureCameraPermission,
  meId: () => useAuthStore.getState().user?.id ?? null
})

// Sala trancada: pedir para entrar e responder aos pedidos, pelo WebSocket; aceito, entra pelo fluxo normal.
setKnockDeps({
  send: (type, payload) => realtime.sendEvent(type, payload),
  findCallId: findChannelCallId,
  join: (target) => callController.joinChannel({ id: target.channelId, name: target.name, serverId: target.serverId }),
  knockSound: () => {
    const { muted, deafened } = useVoiceControlsStore.getState()
    if (!muted && !deafened) playSound('knock')
  }
})
