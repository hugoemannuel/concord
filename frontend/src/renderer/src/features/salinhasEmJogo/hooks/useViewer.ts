import { useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { Viewer } from '../lib/matches'

/**
 * Quem vê o painel: o id, os servidores de que é membro e os que são dele (o
 * dono sempre pode aceitar desafio; quem só tem o cargo aceita pelo post no
 * canal, onde as permissões do servidor aberto são conhecidas).
 */
export function useViewer(): Viewer {
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const servers = useServerStore((s) => s.servers)
  return useMemo(
    () => ({
      userId,
      serverIds: servers.map((s) => s.id),
      manages: servers.filter((s) => s.owner_id === userId).map((s) => s.id)
    }),
    [userId, servers]
  )
}
