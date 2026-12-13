// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/hooks/usePurgeCount.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { countPurge } from '../api/messagePurge'
import { isScopeComplete, type PurgeScope } from '../lib/purgeScope'

const DEBOUNCE_MS = 300

/**
 * Quantas mensagens o alcance apaga; null enquanto conta ou sem alvo escolhido.
 * Mudar nonce conta de novo (o alcance esvaziou entre a contagem e o envio).
 */
export function usePurgeCount(scope: PurgeScope, enabled: boolean, nonce = 0): number | null {
  const [count, setCount] = useState<number | null>(null)
  const { where, targetId, since } = scope
  useEffect(() => {
    setCount(null)
    if (!enabled || !isScopeComplete({ where, targetId, since })) return
    let alive = true
    const timer = setTimeout(() => {
      countPurge({ where, targetId, since })
        .then((n) => alive && setCount(n))
        .catch(() => alive && setCount(null))
    }, DEBOUNCE_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [where, targetId, since, enabled, nonce])
  return count
}
