import { useEffect } from 'react'
import { onRealtimeOpen } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { listGroupCalls } from '../api/calls'
import { createGroupCallTracker } from '../lib/groupCallEvents'
import type { GroupCall } from '../lib/groupCalls'
import { useCallSessionStore } from '../store/callSessionStore'
import { useGroupCallStore } from '../store/groupCallStore'
import { useIncomingCallStore } from '../store/incomingCallStore'

/** Acompanha as chamadas em andamento nos meus grupos: a lista a cada conexão e os call:group entre elas. */
export function useGroupCallsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => {
    if (!signedIn) return
    const store = useGroupCallStore.getState
    const incoming = useIncomingCallStore.getState
    const tracker = createGroupCallTracker({
      meId: () => useAuthStore.getState().user?.id,
      list: listGroupCalls,
      apply: (payload) => store().apply(payload),
      replaceAll: (list) => store().replaceAll(list),
      calls: () => store().calls,
      ringingGroupCallId: () => (incoming().call?.group ? (incoming().call?.callId ?? null) : null),
      stopRinging: () => incoming().clear()
    })
    void tracker.reload()
    const offEvents = onWsEvent(tracker.handle)
    const offOpen = onRealtimeOpen(() => void tracker.reload())
    return () => {
      offEvents()
      offOpen()
      store().replaceAll([])
    }
  }, [signedIn])
}

/** A chamada em andamento no grupo, esteja eu nela ou não. */
export const useGroupCall = (conversationId: string | null): GroupCall | undefined =>
  useGroupCallStore((s) => (conversationId ? s.calls[conversationId] : undefined))

/** Estou na chamada deste grupo? */
export const useInGroupCall = (conversationId: string): boolean =>
  useCallSessionStore((s) => s.phase !== 'idle' && s.kind === 'group' && s.conversationId === conversationId)
