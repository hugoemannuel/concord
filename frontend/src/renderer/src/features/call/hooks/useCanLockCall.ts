import { useEffect } from 'react'
import { getCallState } from '../api/calls'
import { useCallStore } from '../store/callStore'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { Perm } from '../../servers/lib/permissions'

export interface CanLockInput {
  isActiveChannelCall: boolean
  callId: string | null
  localKnown: boolean
  localCanLock: boolean
  storedCallId: string | null
  storedCanLock: boolean
}

/** Decide se a pessoa pode trancar a sala / responder pedidos na call ativa. */
export function resolveCanLock(input: CanLockInput): boolean {
  if (!input.isActiveChannelCall || !input.callId) return false
  if (input.localKnown) return input.localCanLock
  return input.storedCallId === input.callId && input.storedCanLock
}

export async function syncCanLock(
  callId: string,
  serverId: string | null,
  isCancelled: () => boolean
): Promise<void> {
  try {
    const state = await getCallState(callId)
    if (!isCancelled()) {
      useCallLockAccessStore.getState().set(callId, serverId, Boolean(state?.can_lock))
    }
  } catch {
    if (!isCancelled()) {
      useCallLockAccessStore.getState().set(callId, serverId, false)
    }
  }
}

export function startSyncCanLock(
  shouldSync: boolean,
  callId: string | null,
  serverId: string | null
): (() => void) | undefined {
  if (!shouldSync || !callId) return undefined
  let cancelled = false
  void syncCanLock(callId, serverId, () => cancelled)
  return () => {
    cancelled = true
  }
}

/**
 * Indica se o usuário atual pode trancar/destrancar a sala de voz e aceitar ou
 * recusar pedidos de entrada na chamada ativa (LOCK_VOICE_CHANNEL no canal).
 */
export function useCanLockCall(): boolean {
  const isActiveChannelCall = useCallStore((s) => s.type === 'channel' && s.status === 'active')
  const callId = useCallStore((s) => s.callId)
  const serverId = useCallStore((s) => s.serverId)
  const channelId = useCallStore((s) => s.channelId)
  const currentServerId = useServerStore((s) => s.currentServer?.id ?? null)
  const hasChannel = useServerStore((s) =>
    Boolean(channelId && s.channels.some((c) => c.id === channelId))
  )
  const access = useServerAccess()
  const storedCallId = useCallLockAccessStore((s) => s.callId)
  const storedCanLock = useCallLockAccessStore((s) => s.canLock)
  const version = useCallLockAccessStore((s) => s.version)

  const localKnown = Boolean(serverId && channelId && currentServerId === serverId && hasChannel)
  const localCanLock = localKnown ? access.canInChannel(channelId!, Perm.LOCK_VOICE_CHANNEL) : false

  useEffect(
    () => startSyncCanLock(isActiveChannelCall && !localKnown, callId, serverId ?? null),
    [isActiveChannelCall, callId, serverId, localKnown, version]
  )

  return resolveCanLock({
    isActiveChannelCall,
    callId,
    localKnown,
    localCanLock,
    storedCallId,
    storedCanLock
  })
}
