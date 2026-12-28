import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useScreenShareStore } from '../store/screenShareStore'

type Send = (type: string, payload: Record<string, unknown>) => void

/**
 * Conta ao servidor como eu estou na chamada: mudo, fone, transmitindo e o que assisto. Depois de uma queda ele me
 * registra do zero, e sem isto os outros me veriam com o microfone aberto e fora do ar.
 */
export function announceMine(send: Send): void {
  const { callId } = useCallSessionStore.getState()
  if (!callId) return
  const { muted, deafened } = useVoiceControlsStore.getState()
  const { sharing, watching } = useScreenShareStore.getState()
  send('call:voice', { call_id: callId, muted, deafened })
  if (sharing) send('call:screen', { call_id: callId, active: true })
  for (const sharerId of watching) send('call:screen_watch', { call_id: callId, sharer_id: sharerId, watching: true })
}
