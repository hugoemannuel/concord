import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { playSound } from './sounds/soundPlayer'

const access = () => useCallLockAccessStore.getState()

function onLock(p: { call_id: string; locked: boolean }): void {
  if (useCallSessionStore.getState().callId !== p.call_id || access().locked === p.locked) return
  access().setLocked(p.locked)
  const { muted, deafened } = useVoiceControlsStore.getState()
  if (!muted && !deafened) playSound(p.locked ? 'lock' : 'unlock')
}

/** A sala da minha chamada foi trancada ou destrancada. */
export const LOCK_HANDLERS = { 'call:lock': onLock }

/** Tranca ou destranca a sala (só canal de voz, já dentro); quem confirma é o `call:lock` que volta para todos. */
export function toggleRoomLock(send: (type: string, payload: Record<string, unknown>) => void): void {
  const { kind, phase, callId } = useCallSessionStore.getState()
  if (kind === 'channel' && phase === 'active') send('call:lock', { call_id: callId, locked: !access().locked })
}
