import { useEffect } from 'react'
import { onRealtimeReconnect, realtime } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { getCallState, rejoinCall } from '../api/calls'
import { handleCallEvent } from '../lib/callEvents'
import { resyncCall } from '../lib/callResync'
import { rejoinGroupCall } from '../lib/groupRejoin'
import { useCallSessionStore } from '../store/callSessionStore'

const meId = (): string | null => useAuthStore.getState().user?.id ?? null

const ended = (): void => handleCallEvent({ type: 'call:ended', payload: { call_id: useCallSessionStore.getState().callId } }, meId())

const subscribe = (callId: string): void => realtime.subscribe(`call:${callId}`)

async function resync(): Promise<void> {
  const { kind, callId } = useCallSessionStore.getState()
  if (kind === 'group' && callId && !(await rejoinGroupCall(callId, { rejoinCall, subscribe, onEnded: ended }))) return
  await resyncCall({ getState: getCallState, meId: meId(), onEnded: ended })
}

/** Eventos `call:*` do servidor viram estado; ao reconectar o WebSocket a lista é refeita pela API. */
export function useCallEvents(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')

  useEffect(() => {
    if (!signedIn) return
    const offEvents = onWsEvent((event) => handleCallEvent(event, meId()))
    const offReconnect = onRealtimeReconnect(() => void resync())
    return () => {
      offEvents()
      offReconnect()
    }
  }, [signedIn])
}
