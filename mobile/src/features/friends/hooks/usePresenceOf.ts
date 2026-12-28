import { useEffect } from 'react'
import type { PresenceStatus } from '../lib/presenceStatus'
import { usePresenceStore } from '../store/presenceStore'

/** O status de cada pessoa, buscado ao abrir e seguido ao vivo; sem resposta ainda, vale offline. */
export function usePresenceOf(userIds: string[]): (userId: string) => PresenceStatus {
  const statuses = usePresenceStore((s) => s.statuses)
  const key = userIds.join(',')
  useEffect(() => {
    if (key) void usePresenceStore.getState().load(key.split(','))
  }, [key])
  return (userId) => statuses[userId] ?? 'offline'
}
