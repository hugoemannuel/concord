import { useEffect } from 'react'
import { getCallState } from '../api/calls'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'

export function resolveCanLock(
  isActiveChannelCall: boolean,
  callId: string | null,
  storedCallId: string | null,
  storedCanLock: boolean
): boolean {
  if (!isActiveChannelCall || !callId) return false
  return storedCallId === callId && storedCanLock
}

/** Indica se o usuário atual pode trancar/destrancar e aceitar/recusar pedidos na call ativa. */
export function useCanLockCall(): boolean {
  const isActiveChannelCall = useCallSessionStore((s) => s.kind === 'channel' && s.phase === 'active')
  const callId = useCallSessionStore((s) => s.callId)
  const serverId = useCallSessionStore((s) => s.serverId)
  const storedCallId = useCallLockAccessStore((s) => s.callId)
  const storedCanLock = useCallLockAccessStore((s) => s.canLock)
  const version = useCallLockAccessStore((s) => s.version)

  useEffect(() => {
    if (!isActiveChannelCall || !callId) return
    let cancelled = false
    Promise.resolve(getCallState(callId))
      .then((state) => {
        if (!cancelled) {
          useCallLockAccessStore.getState().set(callId, serverId ?? null, Boolean(state?.can_lock))
        }
      })
      .catch(() => {
        if (!cancelled) useCallLockAccessStore.getState().set(callId, serverId ?? null, false)
      })
    return () => {
      cancelled = true
    }
  }, [isActiveChannelCall, callId, serverId, version])

  return resolveCanLock(isActiveChannelCall, callId, storedCallId, storedCanLock)
}
