import { useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { Viewer } from '../lib/matches'

/** Quem vê o painel: o id e os servidores de que é membro. */
export function useViewer(): Viewer {
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const servers = useServerStore((s) => s.servers)
  return useMemo(() => ({ userId, serverIds: servers.map((s) => s.id) }), [userId, servers])
}
