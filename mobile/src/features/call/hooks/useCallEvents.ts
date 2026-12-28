import { useEffect } from 'react'
import { onRealtimeReconnect, realtime } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { getCallState, rejoinCall, startCall } from '../api/calls'
import { announceMine } from '../lib/callAnnounce'
import { handleCallEvent, isMyLeft } from '../lib/callEvents'
import { resyncCall } from '../lib/callResync'
import { rejoinChannelCall } from '../lib/channelRejoin'
import { rejoinGroupCall } from '../lib/groupRejoin'
import { useCallSessionStore } from '../store/callSessionStore'

const meId = (): string | null => useAuthStore.getState().user?.id ?? null

const ended = (): void => handleCallEvent({ type: 'call:ended', payload: { call_id: useCallSessionStore.getState().callId } }, meId())

const ws = {
  send: (type: string, payload: Record<string, unknown>): void => realtime.sendEvent(type, payload),
  subscribe: (room: string): void => realtime.subscribe(room),
  unsubscribe: (room: string): void => realtime.unsubscribe(room)
}

/** Grupo: volta a me registrar e a contar como estou. false = não estou mais nela. */
async function rejoinGroup(callId: string): Promise<boolean> {
  const inside = await rejoinGroupCall(callId, { rejoinCall, subscribe: (id) => ws.subscribe(`call:${id}`), onEnded: ended })
  if (inside) announceMine(ws.send)
  return inside
}

/** Uma volta por vez: a reconexão e o aviso de que o servidor me tirou chegam quase juntos. */
let resyncing = false

async function resync(): Promise<void> {
  const { kind, callId, channelId, phase } = useCallSessionStore.getState()
  if (!callId || resyncing) return
  resyncing = true
  try {
    const live = phase === 'active' || phase === 'reconnecting'
    if (kind === 'group' && !(await rejoinGroup(callId))) return
    if (kind === 'channel' && channelId && live && !(await rejoinChannelCall({ getCallState, startCall, ws }))) return
    await resyncCall({ getState: getCallState, meId: meId(), onEnded: ended })
  } finally {
    resyncing = false
  }
}

/** Desconectado por um moderador, a voz cai junto e a chamada fecha; só depois disso o "saiu" é uma queda. */
const REMOVED_GRACE_MS = 1500

/** Eventos `call:*` do servidor viram estado; ao reconectar o WebSocket a lista é refeita pela API. */
export function useCallEvents(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')

  useEffect(() => {
    if (!signedIn) return
    let back: ReturnType<typeof setTimeout> | undefined
    const offEvents = onWsEvent((event) => {
      handleCallEvent(event, meId())
      if (!isMyLeft(event, meId())) return
      clearTimeout(back)
      back = setTimeout(() => void resync(), REMOVED_GRACE_MS)
    })
    const offReconnect = onRealtimeReconnect(() => void resync())
    return () => {
      clearTimeout(back)
      offEvents()
      offReconnect()
    }
  }, [signedIn])
}
