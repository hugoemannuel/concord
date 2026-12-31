import { router } from 'expo-router'
import { useMemo } from 'react'
import { useCallSessionStore } from '../store/callSessionStore'

/** Abre o chat do canal de voz em que estou; null na chamada direta e na de grupo, que não têm canal. */
export function useOpenCallChat(): (() => void) | null {
  const channelId = useCallSessionStore((s) => s.channelId)
  const serverId = useCallSessionStore((s) => s.serverId)
  const name = useCallSessionStore((s) => s.name)
  return useMemo(() => (channelId && serverId ? () => router.push({ pathname: '/canal/[channelId]', params: { channelId, name, serverId } }) : null), [channelId, serverId, name])
}
