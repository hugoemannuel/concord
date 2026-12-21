import { useEffect, useState } from 'react'
import { useConnectionStore } from '../store/connectionStore'

/**
 * Quantas vezes a conexão abriu desde que a tela montou. Serve de dependência
 * para reler o que se perdeu na queda: muda quando a conexão volta, não quando cai.
 */
export function useConnections(): number {
  const [count, setCount] = useState(0)
  useEffect(
    () =>
      useConnectionStore.subscribe((now, before) => {
        if (now.ws.phase === 'open' && before.ws.phase !== 'open') setCount((n) => n + 1)
      }),
    []
  )
  return count
}
