import { useMemo } from 'react'
import { useServersStore } from '../../servers/store/serversStore'
import type { Viewer } from '../lib/matches'
import { useManagingViewer } from './useManagingViewer'
import { useServerNames } from './useServerNames'

/**
 * Quem vê o post no canal: além do painel, sabe se pode gerenciar o servidor do canal (para "Aceitar desafio
 * pelo <servidor>") e acha o nome de um servidor.
 */
export function usePostViewer(channelId: string): { viewer: Viewer; serverName: (id: string) => string } {
  const serverId = useServersStore((s) => Object.keys(s.channelsByServer).find((id) => s.channelsByServer[id]?.some((c) => c.id === channelId)) ?? null)
  const viewer = useManagingViewer(serverId)
  const serverName = useServerNames()
  return useMemo(() => ({ viewer, serverName }), [viewer, serverName])
}
