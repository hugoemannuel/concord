import { useMemo } from 'react'
import { Perm } from '../../servers/lib/permissions'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useServerStore } from '../../servers/store/serverStore'
import type { Viewer } from '../lib/matches'
import { withOpenServer } from '../lib/team'
import { useViewer } from './useViewer'

/**
 * Quem vê o post no canal: além do painel, sabe se pode gerenciar o servidor
 * aberto (para "Aceitar desafio pelo <servidor>") e acha o nome de um servidor.
 */
export function usePostViewer(): { viewer: Viewer; serverName: (id: string) => string } {
  const base = useViewer()
  const currentId = useServerStore((s) => s.currentServer?.id)
  const servers = useServerStore((s) => s.servers)
  const canManage = useServerAccess().can(Perm.MANAGE_SERVER)
  return useMemo(() => {
    const manages = withOpenServer(base.manages, currentId, canManage)
    const names = new Map(servers.map((s) => [s.id, s.name]))
    return { viewer: { ...base, manages }, serverName: (id) => names.get(id) ?? 'seu servidor' }
  }, [base, canManage, currentId, servers])
}
