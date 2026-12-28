import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useXpStatusStore } from '../store/xpStatusStore'
import {
  createVoiceResyncGate,
  didUnmuteLocally,
  isStaleOwnVoiceState,
  isStaleServerMuteStatus,
  type LocalVoiceView,
  type ServerVoiceView,
  type VoiceResyncGate
} from './xpVoiceSync'

interface CallVoiceSnapshot extends LocalVoiceView {
  voiceStates?: Record<string, ServerVoiceView>
}

function sendCurrentVoice(call: LocalVoiceView, gate: VoiceResyncGate): void {
  if (!call.callId || !gate.allow(call.callId)) return
  useChatStore.getState().sendEvent('call:voice', {
    call_id: call.callId,
    muted: call.muted,
    deafened: call.deafened
  })
}

function ownServerVoice(call: CallVoiceSnapshot, meId: string | undefined): ServerVoiceView | undefined {
  return meId ? call.voiceStates?.[meId] : undefined
}

function handleCallChange(next: CallVoiceSnapshot, prev: CallVoiceSnapshot, gate: VoiceResyncGate): void {
  if (prev.callId && prev.callId !== next.callId) {
    useXpStatusStore.getState().clearCall(prev.callId)
    gate.reset()
  }
  if (didUnmuteLocally(prev, next) && next.callId) {
    useXpStatusStore.getState().clearReason(next.callId, 'muted')
  }
  const meId = useAuthStore.getState().user?.id
  const serverVoice = ownServerVoice(next, meId)
  if (serverVoice !== ownServerVoice(prev, meId) && isStaleOwnVoiceState(next, serverVoice)) {
    sendCurrentVoice(next, gate)
  }
}

/**
 * Escuta `voice:xp_status` do servidor, limpa a pausa local ao desmutar,
 * reconcilia `call:voice` se o servidor divergir do estado local e descarta o
 * estado ao trocar/sair da call ou deslogar. Chamado uma vez na entrada do app.
 */
export function startXpStatus(): () => void {
  const resyncGate = createVoiceResyncGate()
  const offWs = onWsEvent((event) => {
    useXpStatusStore.getState().handleWsEvent(event)
    const call = useCallStore.getState()
    if (isStaleServerMuteStatus(event, call)) sendCurrentVoice(call, resyncGate)
  })
  const offCall = useCallStore.subscribe((next, prev) => handleCallChange(next, prev, resyncGate))
  const offAuth = useAuthStore.subscribe((next, prev) => {
    if (prev.user && !next.user) {
      useXpStatusStore.getState().reset()
      resyncGate.reset()
    }
  })
  return () => {
    offWs()
    offCall()
    offAuth()
  }
}
