// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/hooks/usePurgeTargets.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { getPurgeTargets, type PurgeTargets } from '../api/messagePurge'

/** Servidores (inclusive os que a pessoa saiu) e conversas com mensagens dela. */
export function usePurgeTargets(): PurgeTargets | null {
  const [targets, setTargets] = useState<PurgeTargets | null>(null)
  useEffect(() => {
    let alive = true
    getPurgeTargets()
      .then((t) => alive && setTargets(t))
      .catch(() => alive && setTargets({ servers: [], dms: [] }))
    return () => {
      alive = false
    }
  }, [])
  return targets
}
