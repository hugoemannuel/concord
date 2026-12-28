import { useEffect, useRef } from 'react'
import { realtime } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { createVoiceResyncGate, didUnmuteLocally, isStaleServerMuteStatus, type LocalVoiceView } from '../lib/xpVoiceSync'
import { useXpStatusStore } from '../store/xpStatusStore'

function readLocalVoice(): LocalVoiceView {
  const { callId, phase } = useCallSessionStore.getState()
  const { muted, deafened } = useVoiceControlsStore.getState()
  return { active: phase === 'active', callId, muted, deafened }
}

/** Segue `voice:xp_status`, limpa `muted` ao desmutar, reconcilia `call:voice` e descarta ao sair/deslogar. */
export function useXpStatusEvents(): void {
  const callId = useCallSessionStore((s) => s.callId)
  const phase = useCallSessionStore((s) => s.phase)
  const muted = useVoiceControlsStore((s) => s.muted)
  const deafened = useVoiceControlsStore((s) => s.deafened)
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const previous = useRef<LocalVoiceView>({ active: phase === 'active', callId, muted, deafened })
  const resyncGate = useRef(createVoiceResyncGate())

  useEffect(
    () =>
      onWsEvent((event) => {
        useXpStatusStore.getState().handleWsEvent(event)
        const local = readLocalVoice()
        if (isStaleServerMuteStatus(event, local) && local.callId && resyncGate.current.allow(local.callId)) {
          realtime.sendEvent('call:voice', { call_id: local.callId, muted: false, deafened: false })
        }
      }),
    []
  )

  useEffect(() => {
    const prev = previous.current
    const next: LocalVoiceView = { active: phase === 'active', callId, muted, deafened }
    if (prev.callId && prev.callId !== next.callId) {
      useXpStatusStore.getState().clearCall(prev.callId)
      resyncGate.current.reset()
    }
    if (didUnmuteLocally(prev, next) && next.callId) {
      useXpStatusStore.getState().clearReason(next.callId, 'muted')
    }
    previous.current = next
  }, [callId, phase, muted, deafened])

  useEffect(() => {
    if (!signedIn) {
      useXpStatusStore.getState().reset()
      resyncGate.current.reset()
    }
  }, [signedIn])
}
