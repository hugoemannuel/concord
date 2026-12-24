import { useMemo } from 'react'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { Perm } from '../../servers/lib/permissions'
import { useServersStore } from '../../servers/store/serversStore'
import type { Viewer } from '../lib/matches'
import { withOpenServer } from '../lib/team'
import { useViewer } from './useViewer'

/**
 * Quem vê o post no canal: além do painel, sabe se pode gerenciar o servidor do canal (para "Aceitar desafio
 * pelo <servidor>") e acha o nome de um servidor.
 */
export function usePostViewer(channelId: string): { viewer: Viewer; serverName: (id: string) => string } {
  const base = useViewer()
  const servers = useServersStore((s) => s.servers)
  const serverId = useServersStore((s) => Object.keys(s.channelsByServer).find((id) => s.channelsByServer[id]?.some((c) => c.id === channelId)) ?? null)
  const canManage = useServerSettingsAccess(serverId).can(Perm.MANAGE_SERVER)
  return useMemo(() => {
    const names = new Map(servers.map((s) => [s.id, s.name]))
    return { viewer: { ...base, manages: withOpenServer(base.manages, serverId ?? undefined, canManage) }, serverName: (id) => names.get(id) ?? 'seu servidor' }
  }, [base, canManage, serverId, servers])
}
